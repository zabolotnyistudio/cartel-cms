import fs from 'fs'
import path from 'path'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig } from 'payload'

import { editAccess, hiddenUnlessCan, readAccess } from '../access'
import { getSiteURL } from '../utilities/siteURL'

const L = (uk: string, en: string) => ({ uk, en })

const escapeHTML = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Лист рекрутеру про нову заявку. Адреса — «Контакти компанії» → «Сповіщення» або HR_EMAIL.
 * Відправляється, лише якщо налаштовано SMTP_HOST.
 * Будь-яка помилка відправки лише логуються — заявка в будь-якому разі зберігається.
 */
const notifyHR: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create' || !process.env.SMTP_HOST || req.context?.seed) return doc

  const send = async () => {
    const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch(() => null)
    const to = settings?.notifications?.hrEmail || process.env.HR_EMAIL
    if (!to) return

    let vacancyTitle = '—'
    const vacancyID = typeof doc.vacancy === 'object' ? doc.vacancy?.id : doc.vacancy
    if (vacancyID) {
      const vacancy = await req.payload
        .findByID({ collection: 'vacancies', id: vacancyID, depth: 0, overrideAccess: true, locale: 'uk' })
        .catch(() => null)
      vacancyTitle = vacancy?.title || '—'
    }

    const attachments: { filename: string; path: string }[] = []
    const resumeID = typeof doc.resume === 'object' ? doc.resume?.id : doc.resume
    if (resumeID) {
      const resume = await req.payload
        .findByID({ collection: 'resumes', id: resumeID, depth: 0, overrideAccess: true })
        .catch(() => null)
      const staticDir = req.payload.collections.resumes.config.upload.staticDir
      if (resume?.filename && staticDir) {
        const filePath = path.resolve(staticDir, resume.filename)
        if (fs.existsSync(filePath)) attachments.push({ filename: resume.filename, path: filePath })
      }
    }

    const adminURL = `${getSiteURL(req)}/admin/collections/applications/${doc.id}`
    await req.payload.sendEmail({
      to,
      subject: `Нова заявка: ${vacancyTitle} — ${doc.name}`,
      html: `
        <h2>Нова заявка кандидата</h2>
        <p><b>Вакансія:</b> ${escapeHTML(vacancyTitle)}</p>
        <p><b>Ім’я:</b> ${escapeHTML(doc.name)}</p>
        <p><b>Телефон:</b> <a href="tel:${escapeHTML(doc.phone)}">${escapeHTML(doc.phone)}</a></p>
        <p><b>Резюме:</b> ${attachments.length ? 'у вкладенні' : resumeID ? 'додано — відкрийте заявку в адмінці' : 'не додано'}</p>
        <p><a href="${adminURL}">Відкрити заявку в адмінці</a></p>`,
      attachments,
    })
  }

  // Не блокуємо відповідь кандидату очікуванням SMTP-сервера
  send().catch((err) => req.payload.logger.error({ err, msg: 'Не вдалося надіслати лист про заявку' }))
  return doc
}

/** Видаляючи заявку, видаляємо і файл резюме — персональні дані не мають лишатися на сервері */
const deleteResume: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const resumeID = typeof doc.resume === 'object' ? doc.resume?.id : doc.resume
  if (!resumeID) return doc
  try {
    await req.payload.delete({ collection: 'resumes', id: resumeID, overrideAccess: true, req })
  } catch (err) {
    req.payload.logger.error({ err, msg: 'Не вдалося видалити файл резюме' })
  }
  return doc
}

export const Applications: CollectionConfig = {
  slug: 'applications',
  labels: {
    singular: L('Заявка кандидата', 'Candidate application'),
    plural: L('Заявки кандидатів', 'Candidate applications'),
  },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'phone', 'vacancy', 'status', 'createdAt'],
    group: 'HR',
    hidden: hiddenUnlessCan('applications'),
    description: L(
      'Заявки з форми на сторінці «Вакансії». Доступні лише HR та адміністратору.',
      'Applications from the form on the Vacancies page. Available only to HR and administrators.',
    ),
  },
  access: {
    read: readAccess('applications'),
    create: editAccess('applications'),
    update: editAccess('applications'),
    delete: editAccess('applications'),
    readVersions: readAccess('applications'),
  },
  hooks: {
    afterChange: [notifyHR],
    afterDelete: [deleteResume],
  },
  fields: [
    {
      name: 'status',
      type: 'select',
      label: L('Статус', 'Status'),
      required: true,
      defaultValue: 'new',
      options: [
        { label: L('Нова', 'New'), value: 'new' },
        { label: L('Переглянута', 'Viewed'), value: 'viewed' },
        { label: L('Запрошено на співбесіду', 'Invited'), value: 'invited' },
        { label: L('Відмова', 'Rejected'), value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'hrNote',
      type: 'textarea',
      label: L('Нотатка HR', 'HR note'),
      admin: {
        position: 'sidebar',
        description: L('Бачать лише HR та адміністратор.', 'Visible only to HR and administrators.'),
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: L('Ім’я', 'Name'), required: true, admin: { width: '50%' } },
        { name: 'phone', type: 'text', label: L('Телефон', 'Phone'), required: true, admin: { width: '50%' } },
      ],
    },
    {
      name: 'vacancy',
      type: 'relationship',
      relationTo: 'vacancies',
      label: L('Вакансія', 'Vacancy'),
    },
    {
      name: 'resume',
      type: 'upload',
      relationTo: 'resumes',
      label: L('Резюме (файл)', 'Resume (file)'),
    },
    {
      name: 'resumeLink',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/ResumeLink#ResumeLink',
        },
      },
    },
    {
      name: 'consent',
      type: 'checkbox',
      label: L('Згода на обробку персональних даних', 'Consent to personal data processing'),
      defaultValue: false,
    },
  ],
}
