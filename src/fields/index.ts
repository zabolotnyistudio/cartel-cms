import type { CheckboxField, CollectionAfterChangeHook, Field, GroupField, RowField, TextField, Validate } from 'payload'
import { slugField } from 'payload'

import { slugify } from '../utilities/slugify'

/** Slug, який автоматично генерується з назви (з транслітерацією кирилиці). */
export const slug = (useAsSlug = 'title'): RowField =>
  slugField({
    useAsSlug,
    slugify: ({ valueToSlugify }) => slugify(valueToSlugify),
    overrides: (row) => {
      const field = row.fields.find((f) => 'name' in f && f.name === 'slug') as TextField
      field.label = { uk: 'Адреса в URL (slug)', en: 'URL slug' }
      field.admin = {
        ...field.admin,
        description: {
          uk: 'Створюється автоматично з назви. Після публікації змінюйте обережно: зміниться адреса сторінки.',
          en: 'Generated automatically from the title. Change carefully after publishing: the page address will change.',
        },
      }
      // Ручне введення теж приводимо до коректного вигляду: «Мій Бренд» → «mii-brend»
      field.hooks = {
        ...field.hooks,
        // «Дублювати»: шукаємо вільну адресу …-kopiia, …-kopiia-2, … (інакше друга копія не збережеться)
        beforeDuplicate: [
          async ({ value, req, collection }) => {
            if (typeof value !== 'string' || !value || !collection) return value
            const base = value.replace(/-kopiia(-\d+)?$/, '')
            for (let i = 1; i < 200; i++) {
              const candidate = i === 1 ? `${base}-kopiia` : `${base}-kopiia-${i}`
              const { totalDocs } = await req.payload.count({
                collection: collection.slug as 'pages',
                where: { slug: { equals: candidate } },
                overrideAccess: true,
                req,
              })
              if (!totalDocs) return candidate
            }
            return `${base}-${Date.now()}`
          },
        ],
        beforeValidate: [
          ...(field.hooks?.beforeValidate || []),
          ({ value }) => (typeof value === 'string' && value ? (slugify(value) ?? value) : value),
        ],
      }
      return row
    },
  })

const linkPattern = /^(\/|#|https?:\/\/|mailto:|tel:)/i

export const validateLink: Validate<string | null | undefined> = (value) => {
  if (!value) return true
  if (!linkPattern.test(value.trim())) {
    return 'Посилання має починатися з /, https://, mailto: або tel: — The link must start with /, https://, mailto: or tel:'
  }
  return true
}

/**
 * Обов'язкова назва: українською — завжди, і при створенні документа будь-якою мовою.
 * Англійську версію наявного документа можна зберегти без назви — на сайті тоді
 * показується українська (fallback). Так маркетолог може поправити, наприклад, лише
 * англійський опис бренду, не заповнюючи всі обов'язкові поля.
 */
export const requiredInDefaultLocale: Validate<string | null | undefined> = (value, { req, id }) => {
  if (id && req?.locale && req.locale !== 'uk') return true
  if (typeof value === 'string' && value.trim()) return true
  return 'Це поле є обов’язковим. — This field is required.'
}

/**
 * Запис створили, коли в адмінці була обрана англійська мова вмісту: назва збереглась лише англійською,
 * і на українському сайті заголовок був би порожній. Копіюємо назву в українську версію — її потім можна перекласти.
 */
export const fillDefaultLocale =
  (field: string): CollectionAfterChangeHook =>
  async ({ doc, operation, req, collection, context }) => {
    if (operation !== 'create' || !req.locale || req.locale === 'uk' || req.locale === 'all' || context?.skipFillDefaultLocale) return doc
    const value = (doc as Record<string, unknown>)[field]
    if (typeof value !== 'string' || !value.trim()) return doc
    try {
      await req.payload.update({
        collection: collection.slug as 'pages',
        id: doc.id,
        locale: 'uk',
        data: { [field]: value } as never,
        draft: (doc as { _status?: string })._status === 'draft',
        overrideAccess: true,
        req,
        context: { skipFillDefaultLocale: true },
      })
    } catch (err) {
      req.payload.logger.error({ err, msg: `Не вдалося скопіювати «${field}» в українську версію` })
    }
    return doc
  }

/** «Дублювати»: до назви копії додаємо «(копія)», щоб її було легко відрізнити */
export const markCopy = ({ value }: { value?: unknown }) =>
  typeof value === 'string' && value && !value.endsWith('(копія)') ? `${value} (копія)` : value

export const titleDescription = {
  uk: 'Обов’язково українською. Якщо англійську назву не заповнено, на англійській версії сайту показується українська.',
  en: 'Required in Ukrainian. If the English title is empty, the Ukrainian one is shown on the English site.',
}

/** Поле-посилання (не локалізоване). */
export const linkField = (
  name: string,
  label: { uk: string; en: string },
  extra: Partial<TextField> = {},
): TextField =>
  ({
    name,
    type: 'text',
    label,
    validate: validateLink,
    ...extra,
    admin: {
      description: {
        uk: 'Внутрішнє: /brands (мова додасться автоматично). Зовнішнє: https://example.com',
        en: 'Internal: /brands (language is added automatically). External: https://example.com',
      },
      ...extra.admin,
    },
  }) as TextField

export const urlField = (
  name: string,
  label: { uk: string; en: string },
  extra: Partial<TextField> = {},
): TextField =>
  ({
    name,
    type: 'text',
    label,
    validate: (value: string | null | undefined) => {
      if (!value) return true
      return /^https?:\/\//i.test(value.trim())
        ? true
        : 'Вкажіть повну адресу, що починається з https:// — Enter a full URL starting with https://'
    },
    ...extra,
    admin: { placeholder: 'https://', ...extra.admin },
  }) as TextField

/** Чекбокс «Приховати блок на сайті» — є в кожному блоці. */
export const hideBlockField: CheckboxField = {
  name: 'hidden',
  type: 'checkbox',
  label: { uk: 'Приховати блок на сайті', en: 'Hide block on the website' },
  defaultValue: false,
  admin: {
    description: {
      uk: 'Блок залишиться в адмінці, але не показуватиметься відвідувачам.',
      en: 'The block stays in the admin panel but is not shown to visitors.',
    },
  },
}

export const headingField = (extra: Partial<TextField> = {}): TextField =>
  ({
    name: 'heading',
    type: 'text',
    label: { uk: 'Заголовок', en: 'Heading' },
    localized: true,
    ...extra,
  }) as TextField

export const socialsField = (name = 'socials'): Field => ({
  name,
  type: 'array',
  label: { uk: 'Соціальні мережі', en: 'Social networks' },
  labels: {
    singular: { uk: 'Соцмережа', en: 'Social network' },
    plural: { uk: 'Соцмережі', en: 'Social networks' },
  },
  admin: { initCollapsed: true },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'network',
          type: 'select',
          label: { uk: 'Мережа', en: 'Network' },
          required: true,
          defaultValue: 'instagram',
          options: [
            { label: 'Instagram', value: 'instagram' },
            { label: 'Facebook', value: 'facebook' },
            { label: 'TikTok', value: 'tiktok' },
            { label: 'YouTube', value: 'youtube' },
            { label: 'Telegram', value: 'telegram' },
            { label: 'LinkedIn', value: 'linkedin' },
            { label: { uk: 'Інше', en: 'Other' }, value: 'other' },
          ],
          admin: { width: '30%' },
        },
        urlField('url', { uk: 'Посилання', en: 'Link' }, { required: true, admin: { width: '70%' } }),
      ],
    },
  ],
})

export const seoGroup: GroupField = {
  name: 'seo',
  type: 'group',
  label: { uk: 'SEO та прев’ю в соцмережах', en: 'SEO and social preview' },
  admin: {
    description: {
      uk: 'Заповнюється окремо для кожної мови. Якщо заголовок не заповнено — використовується назва сторінки цією мовою.',
      en: 'Filled in separately for each language. If the title is empty, the page title in that language is used.',
    },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { uk: 'Заголовок для Google (title)', en: 'Search title' },
      admin: { description: { uk: 'До 60 символів', en: 'Up to 60 characters' } },
      maxLength: 120,
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: { uk: 'Опис для Google (description)', en: 'Search description' },
      admin: { description: { uk: '120–160 символів', en: '120–160 characters' } },
      maxLength: 400,
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: { uk: 'Картинка для соцмереж', en: 'Social share image' },
      // Соцмережі показують лише зображення, тож відео тут не пропонуємо (і сервер його не прийме)
      filterOptions: { mimeType: { contains: 'image' } },
      admin: {
        description: {
          uk: 'Фото (JPG або PNG), рекомендовано 1200×630. Якщо не вибрано — береться перше фото сторінки.',
          en: 'A photo (JPG or PNG), 1200×630 recommended. If empty, the first photo of the page is used.',
        },
      },
    },
  ],
}
