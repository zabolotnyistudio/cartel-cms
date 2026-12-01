import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'

import { editAccess, hiddenUnlessCan, publishedOr, readAccess } from '../access'
import { pageBlocks } from '../blocks'
import { fillDefaultLocale, markCopy, requiredInDefaultLocale, seoGroup, slug, titleDescription } from '../fields'
import { livePreviewBreakpoints, pagePreviewURL } from '../utilities/siteURL'

/** Сторінки, на які ведуть меню сайту і службові адреси. Їхню адресу змінювати не можна — інакше меню веде на 404. */
export const SYSTEM_PAGE_SLUGS = ['home', 'about', 'brands', 'investments', 'cooperation', 'vacancies', 'contacts']

const keepSystemSlug: CollectionBeforeValidateHook = ({ data, originalDoc, operation }) => {
  if (operation !== 'update' || !data || !originalDoc?.slug) return data
  if (SYSTEM_PAGE_SLUGS.includes(originalDoc.slug) && data.slug && data.slug !== originalDoc.slug) {
    return { ...data, slug: originalDoc.slug, generateSlug: false }
  }
  return data
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: { uk: 'Сторінка', en: 'Page' },
    plural: { uk: 'Сторінки', en: 'Pages' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    group: { uk: 'Контент сайту', en: 'Website content' },
    hidden: hiddenUnlessCan('pages'),
    description: {
      uk: 'Сторінки сайту складаються з блоків. Додавайте, перетягуйте, приховуйте блоки і натискайте «Опублікувати».',
      en: 'Pages are built from blocks. Add, drag, hide blocks and click “Publish”.',
    },
    livePreview: { url: pagePreviewURL, breakpoints: livePreviewBreakpoints },
    preview: (data, { locale, req }) => pagePreviewURL({ data, locale, req }),
  },
  access: {
    read: publishedOr('pages'),
    readVersions: readAccess('pages'),
    create: editAccess('pages'),
    update: editAccess('pages'),
    delete: editAccess('pages'),
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  hooks: {
    beforeValidate: [keepSystemSlug],
    afterChange: [fillDefaultLocale('title')],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: { uk: 'Назва сторінки', en: 'Page title' },
      required: true,
      localized: true,
      validate: requiredInDefaultLocale,
      admin: { description: titleDescription },
      hooks: { beforeDuplicate: [markCopy] },
    },
    slug('title'),
    {
      type: 'tabs',
      tabs: [
        {
          label: { uk: 'Блоки сторінки', en: 'Page blocks' },
          fields: [
            {
              name: 'layout',
              type: 'blocks',
              label: { uk: 'Блоки', en: 'Blocks' },
              labels: {
                singular: { uk: 'Блок', en: 'Block' },
                plural: { uk: 'Блоки', en: 'Blocks' },
              },
              blocks: pageBlocks,
              admin: {
                description: {
                  uk: 'Структура блоків спільна для UA та EN, тексти заповнюються окремо для кожної мови (перемикач мови — угорі).',
                  en: 'Block structure is shared between UA and EN; texts are filled in separately for each language (language switch at the top).',
                },
              },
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
