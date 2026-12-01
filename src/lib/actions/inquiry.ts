'use server'

import { t } from '../i18n'
import { getPayloadClient } from '../payload'
import { isRateLimited } from '../rateLimit'

export type InquiryFormState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  errors?: Partial<Record<'name' | 'contact' | 'message' | 'consent' | 'direction', string>>
}

const DIRECTIONS = ['business', 'creators', 'general'] as const
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Форма звернення (співпраця, контакти). Зберігає в «Звернення» і надсилає лист (див. колекцію Inquiries). */
export async function submitInquiry(_prev: InquiryFormState, formData: FormData): Promise<InquiryFormState> {
  const locale = String(formData.get('locale') || 'uk')
  const d = t(locale).inquiry

  // Поле-пастка для ботів
  if (String(formData.get('website') || '').trim()) return { status: 'success', message: d.success }

  const str = (key: string, max: number) => String(formData.get(key) || '').trim().slice(0, max)
  const name = str('name', 120)
  const company = str('company', 200)
  const contact = str('contact', 200)
  const links = str('links', 500)
  const message = str('message', 5000)
  const direction = str('direction', 20)
  const source = str('source', 200)
  const consent = formData.get('consent') === 'on' || formData.get('consent') === 'true'

  const errors: InquiryFormState['errors'] = {}
  if (name.length < 2) errors.name = d.errors.name
  const digits = contact.replace(/\D/g, '')
  if (!(emailRe.test(contact) || (digits.length >= 9 && /^[\d\s()+-]+$/.test(contact)))) errors.contact = d.errors.contact
  if (message.length < 5) errors.message = d.errors.message
  if (!DIRECTIONS.includes(direction as (typeof DIRECTIONS)[number])) errors.direction = d.errors.direction
  if (!consent) errors.consent = d.errors.consent
  if (Object.keys(errors).length) return { status: 'error', message: d.error, errors }

  if (await isRateLimited('inquiry')) return { status: 'error', message: d.errors.rate }

  const payload = await getPayloadClient()
  try {
    await payload.create({
      collection: 'inquiries',
      data: {
        name,
        company,
        contact,
        links,
        message,
        direction: direction as (typeof DIRECTIONS)[number],
        consent: true,
        source,
        status: 'new',
      },
      overrideAccess: true,
    })
    return { status: 'success', message: d.success }
  } catch (err) {
    payload.logger.error({ err, msg: 'Помилка збереження звернення' })
    return { status: 'error', message: d.errors.server }
  }
}
