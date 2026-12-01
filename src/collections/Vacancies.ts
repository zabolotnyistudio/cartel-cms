import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { hasText } from '@payloadcms/richtext-lexical/shared'
import type { CollectionConfig } from 'payload'

import { activeVacanciesOr, editAccess, hiddenUnlessCan, readAccess } from '../access'
import { fillDefaultLocale, requiredInDefaultLocale, titleDescription } from '../fields'

const L = (uk: string, en: string) => ({ uk, en })

/** Очищений редактор зберігає порожній абзац; зберігаємо null, щоб на сайті не було порожнього розділу */
const emptyRichTextToNull = ({ value }: { value?: unknown }) => (value && hasText(value as never) ? value : null)

/** Вакансії — лише текст, списки й посилання (без вставки фото й документів, яких сторінка вакансій не показує) */
const textOnlyEditor = lexicalEditor({
  features: ({ defaultFeatures }) => defaultFeatures.filter((f) => !['upload', 'relationship', 'blocks'].includes(f.key)),
})

export const Vacancies: CollectionConfig = {
  slug: 'vacancies',
  labels: {
    singular: L('Вакансія', 'Vacancy'),
    plural: L('Вакансії', 'Vacancies'),
  },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'location', 'status', 'updatedAt'],
    group: 'HR',
    hidden: hiddenUnlessCan('vacancies'),
    description: L(
      'На сайті показуються лише вакансії зі статусом «Активна». Щоб зняти вакансію з сайту — змініть статус на «Неактивна» або «Архів» і збережіть.',
      'Only vacancies with the “Active” status are shown on the website. To remove one, set the status to “Inactive” or “Archived” and save.',
    ),
  },
  access: {
    read: activeVacanciesOr,
    readVersions: readAccess('vacancies'),
    create: editAccess('vacancies'),
    update: editAccess('vacancies'),
    delete: editAccess('vacancies'),
  },
  versions: {
    maxPerDoc: 30,
  },
  hooks: {
    afterChange: [fillDefaultLocale('title')],
  },
  fields: [
    {
      name: 'status',
      type: 'select',
      label: L('Статус', 'Status'),
      required: true,
      defaultValue: 'active',
      options: [
        { label: L('Активна (на сайті)', 'Active (on the website)'), value: 'active' },
        { label: L('Неактивна (прихована)', 'Inactive (hidden)'), value: 'inactive' },
        { label: L('Архів', 'Archived'), value: 'archived' },
      ],
      hooks: {
        // Копія вакансії створюється прихованою, щоб HR спершу її відредагував
        beforeDuplicate: [() => 'inactive'],
      },
      admin: { position: 'sidebar' },
    },
    {
      name: 'title',
      type: 'text',
      label: L('Посада', 'Position'),
      required: true,
      localized: true,
      validate: requiredInDefaultLocale,
      admin: { description: titleDescription },
      hooks: {
        beforeDuplicate: [({ value }) => (value ? `${value} (копія)` : value)],
      },
    },
    {
      name: 'location',
      type: 'text',
      label: L('Локація', 'Location'),
      localized: true,
      admin: { placeholder: 'Київ, ресторан …' },
    },
    {
      name: 'description',
      type: 'textarea',
      label: L('Опис', 'Description'),
      localized: true,
    },
    {
      name: 'responsibilities',
      type: 'richText',
      hooks: { beforeChange: [emptyRichTextToNull] },
      editor: textOnlyEditor,
      label: L('Обов’язки', 'Responsibilities'),
      localized: true,
    },
    {
      name: 'requirements',
      type: 'richText',
      hooks: { beforeChange: [emptyRichTextToNull] },
      editor: textOnlyEditor,
      label: L('Вимоги', 'Requirements'),
      localized: true,
    },
    {
      name: 'conditions',
      type: 'richText',
      hooks: { beforeChange: [emptyRichTextToNull] },
      editor: textOnlyEditor,
      label: L('Умови', 'Conditions'),
      localized: true,
    },
  ],
}
