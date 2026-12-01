import type { CollectionConfig, FieldHook } from 'payload'

import { editAccess, hiddenUnlessCan } from '../access'
import { normalizePath } from '../utilities/normalizePath'

const L = (uk: string, en: string) => ({ uk, en })

const normalizeFrom: FieldHook = ({ value }) => (typeof value === 'string' && value ? normalizePath(value) : value)

/**
 * Переадресації зі старих адрес сайту на нові (301). Застосовуються протягом хвилини після збереження.
 */
export const Redirects: CollectionConfig = {
  slug: 'redirects',
  labels: {
    singular: L('Переадресація', 'Redirect'),
    plural: L('Переадресації', 'Redirects'),
  },
  admin: {
    useAsTitle: 'from',
    defaultColumns: ['from', 'to', 'permanent', 'updatedAt'],
    group: L('Налаштування', 'Settings'),
    hidden: hiddenUnlessCan('redirects'),
    description: L(
      'Перенаправлення зі старих адрес на нові, щоб не втратити позиції в Google і посилання. Зміни діють протягом хвилини.',
      'Redirect old addresses to new ones so search rankings and links are kept. Changes take effect within a minute.',
    ),
  },
  access: {
    // Список читає сам сайт (перевірка адрес), тому читання публічне — тут немає персональних даних
    read: () => true,
    create: editAccess('redirects'),
    update: editAccess('redirects'),
    delete: editAccess('redirects'),
  },
  fields: [
    {
      name: 'from',
      type: 'text',
      label: L('Стара адреса', 'Old address'),
      required: true,
      unique: true,
      index: true,
      hooks: { beforeValidate: [normalizeFrom] },
      admin: {
        placeholder: '/restaurants/old-page.html',
        description: L('Шлях без домену, наприклад /about-us або /restaurants/panorama.html', 'Path without domain, e.g. /about-us'),
      },
      validate: (value: string | null | undefined) => {
        if (!value) return 'Вкажіть стару адресу'
        if (/^\/(api|admin|_next)(\/|$)/.test(value) || /^\/(sitemap\.xml|robots\.txt|favicon\.ico|icon(\.[a-z]+)?)$/.test(value)) {
          return 'Не можна перенаправляти службові адреси (/api, /admin, sitemap.xml, robots.txt)'
        }
        return true
      },
    },
    {
      name: 'to',
      type: 'text',
      label: L('Нова адреса', 'New address'),
      required: true,
      admin: {
        placeholder: '/uk/about',
        description: L('Адреса на цьому сайті (/uk/about) або повне посилання (https://…)', 'Address on this site (/uk/about) or full link (https://…)'),
      },
      validate: (value: string | null | undefined, { siblingData }: { siblingData: { from?: string } }) => {
        if (!value) return 'Вкажіть нову адресу'
        if (!/^(\/|https?:\/\/)/i.test(value.trim())) return 'Адреса має починатися з / або https://'
        if (siblingData?.from && normalizePath(value) === normalizePath(siblingData.from) && value.trim().startsWith('/')) {
          return 'Нова адреса збігається зі старою'
        }
        return true
      },
    },
    {
      name: 'permanent',
      type: 'checkbox',
      label: L('Постійна (301) — рекомендовано для старих сторінок', 'Permanent (301) — recommended for old pages'),
      defaultValue: true,
    },
  ],
}
