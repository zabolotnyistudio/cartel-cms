'use server'

import { ValidationError } from 'payload'

import { RESUME_EXTENSIONS, RESUME_MAX_BYTES, RESUME_MAX_MB, RESUME_MIME_TYPES } from '../../../../collections/Resumes'
import { t } from '../../../../lib/i18n'
import { getPayloadClient } from '../../../../lib/payload'
import { isRateLimited } from '../../../../lib/rateLimit'
import { slugify } from '../../../../utilities/slugify'

export type ApplicationFormState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  errors?: Partial<Record<'name' | 'phone' | 'vacancy' | 'consent' | 'resume', string>>
  /** змінюється з кожною відповіддю, щоб форма могла скинутися після успіху */
  ts?: number
}

/** Перевірка «магічних байтів» — щоб під .pdf не підсунули щось інше */
const signatureMatches = (buf: Buffer, ext: string) => {
  const hex = buf.subarray(0, 8).toString('hex')
  switch (ext) {
    case 'pdf':
      return buf.subarray(0, 5).toString('latin1') === '%PDF-'
    case 'png':
      return hex.startsWith('89504e47')
    case 'jpg':
    case 'jpeg':
      return hex.startsWith('ffd8ff')
    case 'docx':
      return hex.startsWith('504b0304')
    case 'doc':
      return hex.startsWith('d0cf11e0a1b11ae1')
    default:
      return false
  }
}

const mimeByExt: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

export async function submitApplication(
  _prev: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const locale = String(formData.get('locale') || 'uk')
  const d = t(locale).form
  const ts = Date.now()

  // Поле-пастка: людина його не бачить, боти заповнюють. Відповідаємо «успіхом», але нічого не зберігаємо.
  if (String(formData.get('website') || '').trim()) {
    return { status: 'success', message: d.success, ts }
  }

  const name = String(formData.get('name') || '').trim().slice(0, 120)
  const phone = String(formData.get('phone') || '').trim().slice(0, 40)
  const vacancyRaw = String(formData.get('vacancy') || '').trim()
  const consent = formData.get('consent') === 'on' || formData.get('consent') === 'true'
  const file = formData.get('resume')

  const errors: ApplicationFormState['errors'] = {}
  if (name.length < 2) errors.name = d.errors.name
  if (phone.replace(/\D/g, '').length < 9 || !/^[\d\s()+-]+$/.test(phone)) errors.phone = d.errors.phone
  // Вакансія обов'язкова, лише коли є активні вакансії; інакше приймаємо резюме «в базу»
  const hasActive = (await (await getPayloadClient()).count({ collection: 'vacancies', overrideAccess: false, user: null })).totalDocs > 0
  if (!vacancyRaw && hasActive) errors.vacancy = d.errors.vacancy
  if (!consent) errors.consent = d.errors.consent

  let upload: { data: Buffer; mimetype: string; name: string; size: number } | null = null
  if (file && typeof file === 'object' && 'arrayBuffer' in file && file.size > 0) {
    const ext = (file.name.split('.').pop() || '').toLowerCase()
    if (file.size > RESUME_MAX_BYTES) {
      errors.resume = d.errors.fileSize.replace('{max}', String(RESUME_MAX_MB))
    } else if (!RESUME_EXTENSIONS.includes(ext) || (file.type && !RESUME_MIME_TYPES.includes(file.type) && file.type !== 'application/octet-stream')) {
      errors.resume = d.errors.fileType
    } else {
      const data = Buffer.from(await file.arrayBuffer())
      if (!signatureMatches(data, ext)) {
        errors.resume = d.errors.fileType
      } else {
        const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'resume'
        upload = {
          data,
          mimetype: mimeByExt[ext],
          name: `${base.slice(0, 40)}-${ts}.${ext === 'jpeg' ? 'jpg' : ext}`,
          size: data.length,
        }
      }
    }
  }

  const payload = await getPayloadClient()

  // Вакансія має існувати й бути активною (перевіряємо з правами гостя)
  let vacancyID: number | null = null
  if (vacancyRaw && !errors.vacancy) {
    const id = Number(vacancyRaw)
    const found = Number.isInteger(id)
      ? await payload
          .find({ collection: 'vacancies', where: { id: { equals: id } }, overrideAccess: false, depth: 0, limit: 1 })
          .catch(() => null)
      : null
    if (found?.docs[0]) vacancyID = found.docs[0].id
    else errors.vacancy = d.errors.vacancy
  }

  if (Object.keys(errors).length) {
    return { status: 'error', message: d.error, errors, ts }
  }

  // Ліміт рахує лише коректно заповнені заявки, щоб помилки в полях не блокували людину
  if (await isRateLimited('application')) return { status: 'error', message: d.errors.rate, ts }

  try {
    let resumeID: number | undefined
    if (upload) {
      try {
        const resume = await payload.create({ collection: 'resumes', data: {}, file: upload, overrideAccess: true })
        resumeID = resume.id
      } catch (err) {
        // Payload додатково перевіряє вміст файлу (наприклад, пошкоджений PDF)
        if (err instanceof ValidationError) {
          return { status: 'error', message: d.error, errors: { resume: d.errors.fileType }, ts }
        }
        throw err
      }
    }
    await payload.create({
      collection: 'applications',
      data: { name, phone, vacancy: vacancyID, resume: resumeID, consent: true, status: 'new' },
      overrideAccess: true,
    })
    return { status: 'success', message: d.success, ts }
  } catch (err) {
    payload.logger.error({ err, msg: 'Помилка збереження заявки кандидата' })
    return { status: 'error', message: d.errors.server, ts }
  }
}
