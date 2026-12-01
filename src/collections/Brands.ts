import type { CollectionConfig } from 'payload'

import { editAccess, hiddenUnlessCan, publishedOr, readAccess } from '../access'
import { fillDefaultLocale, markCopy, requiredInDefaultLocale, seoGroup, slug, socialsField, titleDescription, urlField } from '../fields'
import { brandPreviewURL, livePreviewBreakpoints } from '../utilities/siteURL'

const L = (uk: string, en: string) => ({ uk, en })

type Sibling = { category?: string }
const isCategory = (category: string) => (data: Sibling) => data?.category === category

export const Brands: CollectionConfig = {
  slug: 'brands',
  labels: {
    singular: L('Бренд', 'Brand'),
    plural: L('Бренди', 'Brands'),
  },
  defaultSort: 'order',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'order', '_status', 'updatedAt'],
    group: L('Контент сайту', 'Website content'),
    hidden: hiddenUnlessCan('brands'),
    listSearchableFields: ['name', 'slug'],
    description: L(
      'Ресторани, готелі та SPA. Контакти бренду автоматично показуються і на сторінці бренду, і на сторінці «Контакти».',
      'Restaurants, hotels and SPA. Brand contacts are shown automatically on the brand page and on the Contacts page.',
    ),
    livePreview: { url: brandPreviewURL, breakpoints: livePreviewBreakpoints },
    preview: (data, { locale, req }) => brandPreviewURL({ data, locale, req }),
  },
  access: {
    read: publishedOr('brands'),
    readVersions: readAccess('brands'),
    create: editAccess('brands'),
    update: editAccess('brands'),
    delete: editAccess('brands'),
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  hooks: {
    afterChange: [fillDefaultLocale('name')],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: L('Назва', 'Name'),
      required: true,
      localized: true,
      validate: requiredInDefaultLocale,
      admin: { description: titleDescription },
      hooks: { beforeDuplicate: [markCopy] },
    },
    slug('name'),
    {
      name: 'category',
      type: 'select',
      label: L('Категорія', 'Category'),
      required: true,
      defaultValue: 'restaurants',
      options: [
        { label: L('Ресторани', 'Restaurants'), value: 'restaurants' },
        { label: L('Готелі', 'Hotels'), value: 'hotels' },
        { label: 'SPA', value: 'spa' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'order',
      type: 'number',
      label: L('Порядок відображення', 'Display order'),
      defaultValue: 10,
      // Очищене поле = 10: однаковий порядок і в SQLite, і в PostgreSQL
      hooks: { beforeValidate: [({ value }) => (typeof value === 'number' && !Number.isNaN(value) ? value : 10)] },
      admin: {
        position: 'sidebar',
        description: L('Менше число — вище у списку.', 'Lower number — higher in the list.'),
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: L('Основне', 'Main'),
          fields: [
            {
              name: 'heroMedia',
              type: 'upload',
              relationTo: 'media',
              label: L('Головне фото або відео', 'Main photo or video'),
              admin: { description: L('Показується у верхній частині сторінки бренду та на картці.', 'Shown at the top of the brand page and on the card.') },
            },
            {
              name: 'cardDescription',
              type: 'textarea',
              localized: true,
              label: L('Короткий опис для картки', 'Short description for the card'),
              maxLength: 300,
            },
            {
              name: 'description',
              type: 'richText',
              localized: true,
              label: L('Опис', 'Description'),
            },
            {
              name: 'mainInfo',
              type: 'array',
              label: L('Основна інформація', 'Key information'),
              labels: { singular: L('Рядок', 'Row'), plural: L('Рядки', 'Rows') },
              admin: {
                description: L('Наприклад: «Кухня — європейська», «Години роботи — 10:00–23:00».', 'E.g. “Cuisine — European”, “Opening hours — 10:00–23:00”.'),
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', localized: true, label: L('Назва', 'Label'), admin: { width: '40%' } },
                    { name: 'value', type: 'text', localized: true, label: L('Значення', 'Value'), admin: { width: '60%' } },
                  ],
                },
              ],
            },
            {
              name: 'gallery',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
              label: L('Галерея', 'Gallery'),
            },
          ],
        },
        {
          label: L('Контакти', 'Contacts'),
          description: L(
            'Ці контакти — єдине джерело: вони показуються на сторінці бренду і в таблиці на сторінці «Контакти».',
            'These contacts are the single source: shown on the brand page and in the table on the Contacts page.',
          ),
          fields: [
            { name: 'address', type: 'text', localized: true, label: L('Адреса', 'Address') },
            urlField('mapsUrl', L('Посилання на Google Maps', 'Google Maps link')),
            {
              type: 'row',
              fields: [
                {
                  name: 'lat',
                  type: 'number',
                  label: L('Широта (для карти)', 'Latitude (for the map)'),
                  min: -90,
                  max: 90,
                  admin: { width: '50%', step: 0.000001, placeholder: '48.6208' },
                  validate: (value: number | null | undefined, { siblingData }: { siblingData: { lng?: number | null } }) =>
                    (value == null) === (siblingData?.lng == null) ||
                    'Вкажіть і широту, і довготу (без них заклад не з’явиться на карті) — Set both latitude and longitude',
                },
                {
                  name: 'lng',
                  type: 'number',
                  label: L('Довгота (для карти)', 'Longitude (for the map)'),
                  min: -180,
                  max: 180,
                  admin: { width: '50%', step: 0.000001, placeholder: '22.2879' },
                  validate: (value: number | null | undefined, { siblingData }: { siblingData: { lat?: number | null } }) =>
                    (value == null) === (siblingData?.lat == null) ||
                    'Вкажіть і широту, і довготу (без них заклад не з’явиться на карті) — Set both latitude and longitude',
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'phone', type: 'text', label: L('Телефон', 'Phone'), admin: { width: '50%', placeholder: '+380 00 000 00 00' } },
                { name: 'email', type: 'email', label: 'Email', admin: { width: '50%' } },
              ],
            },
            socialsField(),
          ],
        },
        {
          label: L('Кнопки', 'Buttons'),
          description: L('Залиште поле порожнім — кнопка не показуватиметься.', 'Leave a field empty and the button will not be shown.'),
          fields: [
            urlField('websiteUrl', L('Офіційний сайт', 'Official website')),
            urlField('menuUrl', L('Меню (посилання)', 'Menu (link)'), {
              admin: { condition: isCategory('restaurants') },
            }),
            urlField('bookingUrl', L('Бронювання (посилання на зовнішню систему)', 'Booking (link to external system)')),
            {
              name: 'receptionPhone',
              type: 'text',
              label: L('Телефон рецепції', 'Reception phone'),
              admin: { condition: isCategory('hotels'), placeholder: '+380 00 000 00 00' },
            },
          ],
        },
        {
          label: 'SEO',
          fields: [seoGroup],
        },
      ],
    },
  ],
}
