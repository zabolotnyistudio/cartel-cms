import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'

import { editAccess, hiddenUnlessCan, readAccess } from '../access'
import { getSiteURL } from '../utilities/siteURL'

const L = (uk: string, en: string) => ({ uk, en })

export const INQUIRY_DIRECTIONS = [
  { value: 'business', label: L('Business Cooperation (компанії, бренди, партнери)', 'Business Cooperation (companies, brands, partners)') },
  { value: 'creators', label: L('Creators & Influencers (блогери, медійні особи)', 'Creators & Influencers (bloggers, media)') },
  { value: 'general', label: L('Загальне питання', 'General question') },
] as const

const escapeHTML = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Лист про нове звернення. Адреса — з «Контакти компанії» або INQUIRY_EMAIL. Помилка не заважає збереженню. */
const notify: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create' || !process.env.SMTP_HOST || req.context?.seed) return doc
  const send = async () => {
    const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch(() => null)
    const to = settings?.notifications?.inquiryEmail || process.env.INQUIRY_EMAIL
    if (!to) return
    const direction = INQUIRY_DIRECTIONS.find((d) => d.value === doc.direction)?.label.uk || doc.direction
    await req.payload.sendEmail({
      to,
      replyTo: /@/.test(doc.contact || '') ? doc.contact : undefined,
      subject: `Нове звернення: ${direction} — ${doc.name}`,
      html: `
        <h2>Нове звернення з сайту</h2>
        <p><b>Напрям:</b> ${escapeHTML(direction)}</p>
        <p><b>Ім’я:</b> ${escapeHTML(doc.name)}</p>
        <p><b>Компанія / профіль:</b> ${escapeHTML(doc.company || '—')}</p>
        <p><b>Email або телефон:</b> ${escapeHTML(doc.contact)}</p>
        <p><b>Посилання:</b> ${escapeHTML(doc.links || '—')}</p>
        <p><b>Пропозиція:</b><br>${escapeHTML(doc.message).replace(/\n/g, '<br>')}</p>
        <p><b>Сторінка:</b> ${escapeHTML(doc.source || '—')}</p>
        <p><a href="${getSiteURL(req)}/admin/collections/inquiries/${doc.id}">Відкрити в адмінці</a></p>`,
    })
  }
  send().catch((err) => req.payload.logger.error({ err, msg: 'Не вдалося надіслати лист про звернення' }))
  return doc
}

export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: {
    singular: L('Звернення', 'Inquiry'),
    plural: L('Звернення', 'Inquiries'),
  },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'direction', 'contact', 'status', 'createdAt'],
    group: L('Звернення з сайту', 'Website inquiries'),
    hidden: hiddenUnlessCan('inquiries'),
    description: L(
      'Заявки з форм на сторінках «Співпраця» та «Контакти». Нові звернення також надходять листом (див. «Контакти компанії» → «Сповіщення»).',
      'Requests from the forms on the Cooperation and Contacts pages. New ones are also sent by email (see “Company contacts” → “Notifications”).',
    ),
  },
  access: {
    read: readAccess('inquiries'),
    create: editAccess('inquiries'),
    update: editAccess('inquiries'),
    delete: editAccess('inquiries'),
  },
  hooks: {
    afterChange: [notify],
  },
  fields: [
    {
      name: 'status',
      type: 'select',
      label: L('Статус', 'Status'),
      required: true,
      defaultValue: 'new',
      options: [
        { label: L('Нове', 'New'), value: 'new' },
        { label: L('В роботі', 'In progress'), value: 'inProgress' },
        { label: L('Опрацьовано', 'Done'), value: 'done' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'note',
      type: 'textarea',
      label: L('Нотатка', 'Note'),
      admin: { position: 'sidebar' },
    },
    {
      name: 'direction',
      type: 'select',
      label: L('Напрям', 'Direction'),
      required: true,
      defaultValue: 'general',
      options: INQUIRY_DIRECTIONS.map((d) => ({ label: d.label, value: d.value })),
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: L('Ім’я', 'Name'), required: true, admin: { width: '50%' } },
        { name: 'company', type: 'text', label: L('Компанія / профіль', 'Company / profile'), admin: { width: '50%' } },
      ],
    },
    { name: 'contact', type: 'text', label: L('Email або телефон', 'Email or phone'), required: true },
    { name: 'links', type: 'text', label: L('Сайт / соцмережі', 'Website / social media') },
    { name: 'message', type: 'textarea', label: L('Опис пропозиції', 'Proposal'), required: true },
    {
      type: 'row',
      fields: [
        { name: 'consent', type: 'checkbox', label: L('Згода на обробку персональних даних', 'Consent to data processing'), admin: { width: '50%' } },
        { name: 'source', type: 'text', label: L('Сторінка, з якої надіслано', 'Sent from page'), admin: { width: '50%', readOnly: true } },
      ],
    },
  ],
}
