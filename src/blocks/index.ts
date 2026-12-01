import type { Block, Field } from 'payload'

import { headingField, hideBlockField, linkField, urlField, validateLink } from '../fields'

const L = (uk: string, en: string) => ({ uk, en })

const media = (name: string, label = L('Фото або відео', 'Photo or video'), extra: Record<string, unknown> = {}): Field =>
  ({ name, type: 'upload', relationTo: 'media', label, ...extra }) as Field

const text = (name: string, label: { uk: string; en: string }, extra: Record<string, unknown> = {}): Field =>
  ({ name, type: 'text', label, localized: true, ...extra }) as Field

const textarea = (name: string, label: { uk: string; en: string }, extra: Record<string, unknown> = {}): Field =>
  ({ name, type: 'textarea', label, localized: true, ...extra }) as Field

/** Кнопка показується, коли заповнено і текст, і посилання — тому адмінка не дасть зберегти лише одне з них */
const button = (): Field => ({
  type: 'row',
  fields: [
    text('buttonText', L('Текст кнопки', 'Button text'), {
      admin: { width: '50%' },
      validate: (value: string | null | undefined, { siblingData, req }: { siblingData: { buttonLink?: string }; req: { locale?: string } }) =>
        req?.locale && req.locale !== 'uk'
          ? true // англійський текст можна не заповнювати — тоді показується український
          : !siblingData?.buttonLink || Boolean(value?.trim()) || 'Вкажіть текст кнопки — Add the button text',
    }),
    linkField('buttonLink', L('Посилання кнопки', 'Button link'), {
      admin: { width: '50%' },
      validate: (value: string | null | undefined, { siblingData }: { siblingData: { buttonText?: string } }) => {
        const format = validateLink(value, {} as never)
        if (format !== true) return format
        return !siblingData?.buttonText?.trim() || Boolean(value?.trim()) || 'Вкажіть посилання для кнопки — Add the button link'
      },
    }),
  ],
})

/** Кожен блок отримує першим полем «Приховати блок на сайті». */
const block = (config: Block): Block => ({
  ...config,
  fields: [hideBlockField, ...config.fields],
})

export const HeroBlock = block({
  slug: 'hero',
  interfaceName: 'HeroBlock',
  labels: { singular: L('Hero (головний екран)', 'Hero'), plural: L('Hero', 'Hero') },
  fields: [
    media('media', L('Фонове фото або відео', 'Background photo or video')),
    headingField({ label: L('Заголовок', 'Heading') }),
    textarea('subheading', L('Підзаголовок', 'Subheading')),
    button(),
    {
      name: 'fullHeight',
      type: 'checkbox',
      label: L('На весь екран', 'Full screen height'),
      defaultValue: true,
    },
  ],
})

export const TextImageBlock = block({
  slug: 'textImage',
  interfaceName: 'TextImageBlock',
  labels: { singular: L('Текст із фото', 'Text with image'), plural: L('Текст із фото', 'Text with image') },
  fields: [
    headingField(),
    { name: 'text', type: 'richText', label: L('Текст', 'Text'), localized: true },
    media('image', L('Фото', 'Image')),
    {
      name: 'imagePosition',
      type: 'radio',
      label: L('Розташування фото', 'Image position'),
      defaultValue: 'right',
      options: [
        { label: L('Фото зліва', 'Image on the left'), value: 'left' },
        { label: L('Фото справа', 'Image on the right'), value: 'right' },
      ],
      admin: { layout: 'horizontal' },
    },
    button(),
  ],
})

export const LargeImageBlock = block({
  slug: 'largeImage',
  interfaceName: 'LargeImageBlock',
  labels: { singular: L('Велике зображення', 'Large image'), plural: L('Великі зображення', 'Large images') },
  fields: [
    media('media', L('Зображення або відео', 'Image or video'), { required: true }),
    text('caption', L('Підпис', 'Caption')),
    { name: 'fullWidth', type: 'checkbox', label: L('На всю ширину екрана', 'Full screen width'), defaultValue: true },
  ],
})

export const GalleryBlock = block({
  slug: 'gallery',
  interfaceName: 'GalleryBlock',
  labels: { singular: L('Галерея', 'Gallery'), plural: L('Галереї', 'Galleries') },
  fields: [
    headingField(),
    {
      name: 'images',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      label: L('Фото', 'Images'),
      admin: { description: L('Можна вибрати кілька фото одразу. Порядок змінюється перетягуванням.', 'You can select several images. Drag to reorder.') },
    },
  ],
})

export const CardsBlock = block({
  slug: 'cards',
  interfaceName: 'CardsBlock',
  labels: { singular: L('Картки / акценти проєктів', 'Cards / highlights'), plural: L('Картки', 'Cards') },
  fields: [
    headingField(),
    textarea('intro', L('Вступний текст', 'Intro text')),
    {
      name: 'columns',
      type: 'select',
      label: L('Карток у ряду', 'Cards per row'),
      defaultValue: '3',
      options: ['2', '3', '4'].map((v) => ({ label: v, value: v })),
    },
    {
      name: 'items',
      type: 'array',
      label: L('Картки', 'Cards'),
      labels: { singular: L('Картка', 'Card'), plural: L('Картки', 'Cards') },
      fields: [
        media('image', L('Фото', 'Image')),
        text('title', L('Заголовок картки', 'Card title')),
        textarea('text', L('Текст картки', 'Card text')),
        {
          type: 'row',
          fields: [
            text('linkText', L('Текст посилання', 'Link text'), { admin: { width: '50%' } }),
            linkField('link', L('Посилання', 'Link'), { admin: { width: '50%' } }),
          ],
        },
      ],
    },
  ],
})

export const BrandsBlock = block({
  slug: 'brands',
  interfaceName: 'BrandsBlock',
  labels: { singular: L('Бренди (з каталогу)', 'Brands (from catalog)'), plural: L('Бренди', 'Brands') },
  fields: [
    headingField(),
    textarea('intro', L('Вступний текст', 'Intro text')),
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          type: 'select',
          label: L('Які бренди показати', 'Which brands to show'),
          defaultValue: 'all',
          options: [
            { label: L('Усі категорії', 'All categories'), value: 'all' },
            { label: L('Ресторани', 'Restaurants'), value: 'restaurants' },
            { label: L('Готелі', 'Hotels'), value: 'hotels' },
            { label: 'SPA', value: 'spa' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: L('Скільки показати', 'How many to show'),
          defaultValue: 6,
          min: 1,
          max: 50,
          admin: { width: '50%' },
        },
      ],
    },
    button(),
  ],
})

export const InvestmentBlock = block({
  slug: 'investment',
  interfaceName: 'InvestmentBlock',
  labels: { singular: L('Інвестиційний проєкт', 'Investment project'), plural: L('Інвестиційні проєкти', 'Investment projects') },
  fields: [
    headingField(),
    {
      name: 'projects',
      type: 'relationship',
      relationTo: 'investments',
      hasMany: true,
      label: L('Проєкти', 'Projects'),
      admin: {
        description: L(
          'Залиште порожнім, щоб автоматично показати всі опубліковані проєкти (за порядком).',
          'Leave empty to show all published projects automatically (by order).',
        ),
      },
    },
  ],
})

export const StatsBlock = block({
  slug: 'stats',
  interfaceName: 'StatsBlock',
  labels: { singular: L('Статистика (цифри)', 'Statistics'), plural: L('Статистика', 'Statistics') },
  fields: [
    headingField(),
    {
      name: 'items',
      type: 'array',
      label: L('Показники', 'Figures'),
      labels: { singular: L('Показник', 'Figure'), plural: L('Показники', 'Figures') },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'value', type: 'text', label: L('Число', 'Number'), required: true, admin: { width: '30%', placeholder: '25+' } },
            text('label', L('Підпис', 'Label'), { admin: { width: '70%' } }),
          ],
        },
      ],
    },
  ],
})

export const QuotesBlock = block({
  slug: 'quotes',
  interfaceName: 'QuotesBlock',
  labels: { singular: L('Цитати', 'Quotes'), plural: L('Цитати', 'Quotes') },
  fields: [
    headingField(),
    {
      name: 'items',
      type: 'array',
      label: L('Цитати', 'Quotes'),
      labels: { singular: L('Цитата', 'Quote'), plural: L('Цитати', 'Quotes') },
      fields: [
        textarea('quote', L('Текст цитати', 'Quote text')),
        {
          type: 'row',
          fields: [
            text('author', L('Автор', 'Author'), { admin: { width: '50%' } }),
            text('role', L('Посада / хто це', 'Role / who'), { admin: { width: '50%' } }),
          ],
        },
        media('photo', L('Фото автора', 'Author photo')),
      ],
    },
  ],
})

export const VideoBlock = block({
  slug: 'video',
  interfaceName: 'VideoBlock',
  labels: { singular: L('Відео', 'Video'), plural: L('Відео', 'Videos') },
  fields: [
    headingField(),
    {
      name: 'source',
      type: 'radio',
      label: L('Джерело відео', 'Video source'),
      defaultValue: 'url',
      options: [
        { label: L('Посилання YouTube / Vimeo', 'YouTube / Vimeo link'), value: 'url' },
        { label: L('Файл із медіатеки', 'File from media library'), value: 'file' },
      ],
      admin: { layout: 'horizontal' },
    },
    urlField('url', L('Посилання на відео', 'Video link'), {
      admin: {
        condition: (_: unknown, sibling: { source?: string }) => sibling?.source !== 'file',
        description: L('Наприклад https://www.youtube.com/watch?v=… або https://vimeo.com/…', 'E.g. https://www.youtube.com/watch?v=… or https://vimeo.com/…'),
      },
    }),
    media('file', L('Відеофайл', 'Video file'), {
      filterOptions: { mimeType: { contains: 'video' } },
      admin: { condition: (_: unknown, sibling: { source?: string }) => sibling?.source === 'file' },
    }),
    media('poster', L('Обкладинка (необов’язково)', 'Poster image (optional)'), {
      filterOptions: { mimeType: { contains: 'image' } },
      admin: { condition: (_: unknown, sibling: { source?: string }) => sibling?.source === 'file' },
    }),
    text('caption', L('Підпис', 'Caption')),
  ],
})

export const CTABlock = block({
  slug: 'cta',
  interfaceName: 'CTABlock',
  labels: { singular: L('Заклик до дії (CTA)', 'Call to action'), plural: L('CTA', 'CTA') },
  fields: [
    headingField(),
    textarea('text', L('Текст', 'Text')),
    button(),
    media('background', L('Фонове фото (необов’язково)', 'Background image (optional)')),
  ],
})

export const TeamBlock = block({
  slug: 'team',
  interfaceName: 'TeamBlock',
  labels: { singular: L('Команда', 'Team'), plural: L('Команда', 'Team') },
  fields: [
    headingField(),
    textarea('intro', L('Вступний текст', 'Intro text')),
    {
      name: 'members',
      type: 'array',
      label: L('Люди', 'People'),
      labels: { singular: L('Людина', 'Person'), plural: L('Люди', 'People') },
      fields: [
        media('photo', L('Фото', 'Photo')),
        {
          type: 'row',
          fields: [
            text('name', L('Ім’я', 'Name'), { admin: { width: '50%' } }),
            text('position', L('Посада', 'Position'), { admin: { width: '50%' } }),
          ],
        },
        textarea('bio', L('Коротко про людину', 'Short bio')),
      ],
    },
  ],
})

export const SignatureEventsBlock = block({
  slug: 'signatureEvents',
  interfaceName: 'SignatureEventsBlock',
  labels: { singular: L('Знакові події (Signature Events)', 'Signature Events'), plural: L('Знакові події', 'Signature Events') },
  fields: [
    headingField(),
    textarea('intro', L('Вступний текст', 'Intro text')),
    {
      name: 'events',
      type: 'array',
      label: L('Події', 'Events'),
      labels: { singular: L('Подія', 'Event'), plural: L('Події', 'Events') },
      admin: { description: L('Порядок подій змінюється перетягуванням.', 'Drag to reorder events.') },
      fields: [
        {
          type: 'row',
          fields: [
            text('title', L('Назва події', 'Event title'), { admin: { width: '60%' } }),
            text('date', L('Дата (як показати на сайті)', 'Date (as shown on the site)'), {
              admin: { width: '40%', placeholder: 'Червень 2024' },
            }),
          ],
        },
        textarea('description', L('Короткий підпис', 'Short caption')),
        {
          name: 'images',
          type: 'upload',
          relationTo: 'media',
          hasMany: true,
          label: L('Фотографії', 'Photos'),
        },
        urlField('videoUrl', L('Відео YouTube / Vimeo (необов’язково)', 'YouTube / Vimeo video (optional)')),
      ],
    },
  ],
})

export const ContactsBlock = block({
  slug: 'contacts',
  interfaceName: 'ContactsBlock',
  labels: { singular: L('Контакти', 'Contacts'), plural: L('Контакти', 'Contacts') },
  fields: [
    headingField(),
    {
      type: 'collapsible',
      label: L('Що показати', 'What to show'),
      admin: {
        description: L(
          'Дані беруться автоматично: контакти компанії — з розділу «Контакти компанії», контакти закладів — з карток брендів.',
          'Data is taken automatically: company contacts from “Company contacts”, venue contacts from brand cards.',
        ),
      },
      fields: [
        { name: 'showCompany', type: 'checkbox', label: L('Контакти компанії', 'Company contacts'), defaultValue: true },
        { name: 'showBrands', type: 'checkbox', label: L('Таблиця всіх ресторанів, готелів і SPA', 'Table of all restaurants, hotels and SPA'), defaultValue: true },
        { name: 'showRecruiter', type: 'checkbox', label: L('Контакти рекрутера', 'Recruiter contacts'), defaultValue: false },
      ],
    },
  ],
})

export const ContactFormBlock = block({
  slug: 'contactForm',
  interfaceName: 'ContactFormBlock',
  labels: { singular: L('Форма звернення', 'Contact form'), plural: L('Форми звернення', 'Contact forms') },
  fields: [
    headingField(),
    textarea('intro', L('Текст над формою', 'Text above the form')),
    {
      type: 'row',
      fields: [
        {
          name: 'defaultDirection',
          type: 'select',
          label: L('Напрям за замовчуванням', 'Default direction'),
          defaultValue: 'business',
          options: [
            { label: 'Business Cooperation', value: 'business' },
            { label: 'Creators & Influencers', value: 'creators' },
            { label: L('Загальне питання', 'General question'), value: 'general' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'showDirection',
          type: 'checkbox',
          label: L('Дати відвідувачу обрати напрям', 'Let the visitor choose the direction'),
          defaultValue: true,
          admin: { width: '50%', style: { alignSelf: 'flex-end' } },
        },
      ],
    },
  ],
})

export const pageBlocks: Block[] = [
  HeroBlock,
  TextImageBlock,
  LargeImageBlock,
  GalleryBlock,
  CardsBlock,
  BrandsBlock,
  InvestmentBlock,
  StatsBlock,
  QuotesBlock,
  VideoBlock,
  CTABlock,
  TeamBlock,
  SignatureEventsBlock,
  ContactsBlock,
  ContactFormBlock,
]
