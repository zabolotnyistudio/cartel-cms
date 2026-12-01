import type { GlobalConfig } from 'payload'

import { canRead, editAccess, hiddenUnlessCan, readAccess } from '../access'
import { socialsField, urlField } from '../fields'

const L = (uk: string, en: string) => ({ uk, en })

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: L('Контакти компанії', 'Company contacts'),
  admin: {
    group: L('Контент сайту', 'Website content'),
    hidden: hiddenUnlessCan('settings'),
    description: L(
      'Загальні контакти, соцмережі, контакти рекрутера та юридична інформація у футері. Зміни одразу з’являються на всіх сторінках.',
      'General contacts, social networks, recruiter contacts and legal info in the footer. Changes appear on all pages at once.',
    ),
  },
  access: {
    read: () => true,
    readVersions: readAccess('settings'),
    update: editAccess('settings'),
  },
  versions: {
    max: 30,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: L('Компанія', 'Company'),
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'phone', type: 'text', label: L('Загальний телефон', 'Main phone'), admin: { width: '50%', placeholder: '+380 00 000 00 00' } },
                { name: 'email', type: 'email', label: L('Загальний email', 'Main email'), admin: { width: '50%' } },
              ],
            },
            { name: 'officeAddress', type: 'text', localized: true, label: L('Адреса офісу', 'Office address') },
            urlField('officeMapsUrl', L('Офіс на Google Maps', 'Office on Google Maps')),
            socialsField(),
          ],
        },
        {
          label: L('Контакти рекрутера', 'Recruiter contacts'),
          description: L('Показуються на сторінці «Вакансії».', 'Shown on the Vacancies page.'),
          fields: [
            {
              name: 'recruiter',
              type: 'group',
              label: L('Контакти рекрутера', 'Recruiter contacts'),
              fields: [
                { name: 'phone', type: 'text', label: L('Телефон', 'Phone'), admin: { placeholder: '+380 00 000 00 00' } },
                { name: 'telegram', type: 'text', label: 'Telegram', admin: { placeholder: '@username', description: L('Нікнейм (@name) або посилання t.me/…', 'Username (@name) or t.me/… link') } },
                { name: 'instagram', type: 'text', label: 'Instagram', admin: { placeholder: '@username', description: L('Нікнейм (@name) або посилання', 'Username (@name) or link') } },
                { name: 'viber', type: 'text', label: 'Viber', admin: { placeholder: '+380 00 000 00 00', description: L('Номер телефону у Viber', 'Viber phone number') } },
              ],
            },
          ],
        },
        {
          label: L('Сповіщення', 'Notifications'),
          description: L(
            'Куди надсилати листи про нові заявки з сайту. Якщо поле порожнє, використовується адреса з налаштувань сервера.',
            'Where to send emails about new website requests. If empty, the address from the server settings is used.',
          ),
          fields: [
            {
              name: 'notifications',
              type: 'group',
              label: L('Сповіщення на email', 'Email notifications'),
              // Внутрішні адреси — не для публічного API
              access: { read: ({ req }) => canRead(req.user, 'settings') },
              fields: [
                { name: 'hrEmail', type: 'email', label: L('Email рекрутера (заявки кандидатів)', 'Recruiter email (candidate applications)') },
                { name: 'inquiryEmail', type: 'email', label: L('Email для звернень (співпраця, контакти)', 'Email for inquiries (cooperation, contacts)') },
              ],
            },
          ],
        },
        {
          label: L('Аналітика', 'Analytics'),
          description: L(
            'Вставте лише ідентифікатори — код лічильників підключиться автоматично на всіх сторінках сайту. Порожнє поле — лічильник вимкнено.',
            'Paste only the IDs — the tracking code is added automatically to all pages. Empty field — tracker disabled.',
          ),
          fields: [
            {
              name: 'analytics',
              type: 'group',
              label: L('Аналітика', 'Analytics'),
              fields: [
                {
                  name: 'gtmId',
                  type: 'text',
                  label: 'Google Tag Manager ID',
                  admin: { placeholder: 'GTM-XXXXXXX' },
                  validate: (v: string | null | undefined) =>
                    !v || /^GTM-[A-Z0-9]{4,12}$/.test(v.trim()) ? true : 'Формат: GTM-XXXXXXX',
                },
                {
                  name: 'ga4Id',
                  type: 'text',
                  label: 'Google Analytics 4 Measurement ID',
                  admin: {
                    placeholder: 'G-XXXXXXXXXX',
                    description: L('Не заповнюйте, якщо GA4 вже налаштовано всередині GTM.', 'Leave empty if GA4 is already configured inside GTM.'),
                  },
                  validate: (v: string | null | undefined) =>
                    !v || /^G-[A-Z0-9]{4,14}$/.test(v.trim()) ? true : 'Формат: G-XXXXXXXXXX',
                },
                {
                  name: 'metaPixelId',
                  type: 'text',
                  label: 'Meta Pixel ID',
                  admin: { placeholder: '123456789012345' },
                  validate: (v: string | null | undefined) =>
                    !v || /^\d{6,20}$/.test(v.trim()) ? true : 'Лише цифри, наприклад 123456789012345',
                },
              ],
            },
          ],
        },
        {
          label: L('Футер', 'Footer'),
          fields: [
            {
              name: 'footerText',
              type: 'textarea',
              localized: true,
              label: L('Короткий текст у футері', 'Short footer text'),
            },
            {
              name: 'legal',
              type: 'textarea',
              localized: true,
              label: L('Юридична інформація', 'Legal information'),
              admin: { description: L('Назва юрособи, ЄДРПОУ, копірайт тощо.', 'Legal entity name, registration number, copyright, etc.') },
            },
          ],
        },
      ],
    },
  ],
}
