import type { CollectionConfig } from 'payload'

import { editAccess, hiddenUnlessCan, publishedOr, readAccess } from '../access'
import { fillDefaultLocale, markCopy, requiredInDefaultLocale, titleDescription, urlField } from '../fields'
import { investmentPreviewURL, livePreviewBreakpoints } from '../utilities/siteURL'

const L = (uk: string, en: string) => ({ uk, en })

export const Investments: CollectionConfig = {
  slug: 'investments',
  labels: {
    singular: L('Інвестиційний проєкт', 'Investment project'),
    plural: L('Інвестиції', 'Investments'),
  },
  defaultSort: ['order', '-createdAt'],
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'order', '_status', 'updatedAt'],
    group: L('Контент сайту', 'Website content'),
    hidden: hiddenUnlessCan('investments'),
    description: L(
      'Проєкти автоматично з’являються на сторінці «Інвестиції» після публікації.',
      'Projects appear on the Investments page automatically after publishing.',
    ),
    livePreview: { url: investmentPreviewURL, breakpoints: livePreviewBreakpoints },
    preview: (data, { locale, req }) => investmentPreviewURL({ data, locale, req }),
  },
  access: {
    read: publishedOr('investments'),
    readVersions: readAccess('investments'),
    create: editAccess('investments'),
    update: editAccess('investments'),
    delete: editAccess('investments'),
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  hooks: {
    afterChange: [fillDefaultLocale('title')],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: L('Назва проєкту', 'Project title'),
      required: true,
      localized: true,
      validate: requiredInDefaultLocale,
      admin: { description: titleDescription },
      hooks: { beforeDuplicate: [markCopy] },
    },
    {
      name: 'media',
      type: 'upload',
      relationTo: 'media',
      label: L('Велике фото або відео', 'Large photo or video'),
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: L('Короткий опис', 'Short description'),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'buttonText',
          type: 'text',
          localized: true,
          label: L('Текст кнопки', 'Button text'),
          admin: {
            width: '40%',
            placeholder: 'Детальніше на сайті проєкту',
            description: L('Якщо порожньо — «Детальніше на сайті проєкту». Кнопка показується, коли вказано посилання.', 'If empty — “Learn more on the project website”. The button is shown when a link is set.'),
          },
        },
        urlField('buttonUrl', L('Посилання кнопки (сайт проєкту)', 'Button link (project website)'), {
          admin: { width: '60%' },
          validate: (value: string | null | undefined, { siblingData }: { siblingData: { buttonText?: string } }) => {
            if (!value) return siblingData?.buttonText?.trim() ? 'Вкажіть посилання для кнопки — Add the button link' : true
            return /^https?:\/\//i.test(value.trim()) || 'Вкажіть повну адресу, що починається з https:// — Enter a full URL starting with https://'
          },
        }),
      ],
    },
    {
      name: 'order',
      type: 'number',
      label: L('Порядок відображення', 'Display order'),
      defaultValue: 10,
      hooks: { beforeValidate: [({ value }) => (typeof value === 'number' && !Number.isNaN(value) ? value : 10)] },
      admin: {
        position: 'sidebar',
        description: L('Менше число — вище у списку.', 'Lower number — higher in the list.'),
      },
    },
  ],
}
