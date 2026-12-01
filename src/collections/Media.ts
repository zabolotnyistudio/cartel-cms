import path from 'path'
import type { CollectionConfig } from 'payload'
import { fileURLToPath } from 'url'

import { editAccess, hiddenUnlessCan } from '../access'
import { notFoundIfMissing } from '../utilities/uploadHandlers'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: { uk: 'Файл', en: 'File' },
    plural: { uk: 'Медіатека', en: 'Media library' },
  },
  admin: {
    group: { uk: 'Контент сайту', en: 'Website content' },
    hidden: hiddenUnlessCan('media'),
    defaultColumns: ['filename', 'alt', 'mimeType', 'updatedAt'],
    description: {
      uk: 'Фото та відео для сайту. Перетягніть файл сюди або натисніть «Створити».',
      en: 'Photos and videos for the website. Drag a file here or click “Create”.',
    },
  },
  access: {
    read: () => true,
    create: editAccess('media'),
    update: editAccess('media'),
    delete: editAccess('media'),
  },
  upload: {
    // Локальне зберігання. Для S3/R2 достатньо підключити @payloadcms/storage-s3 у payload.config.ts
    staticDir: process.env.MEDIA_DIR || path.resolve(dirname, '../../media'),
    mimeTypes: ['image/*', 'video/*'],
    focalPoint: true,
    crop: true,
    imageSizes: [
      // WebP: у 1,5–2 рази легше за JPEG при тій самій якості — сайт швидше відкривається на телефонах
      { name: 'card', width: 800, withoutEnlargement: true, formatOptions: { format: 'webp', options: { quality: 78 } } },
      { name: 'large', width: 1920, withoutEnlargement: true, formatOptions: { format: 'webp', options: { quality: 80 } } },
    ],
    adminThumbnail: 'card',
    handlers: [notFoundIfMissing],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      localized: true,
      label: { uk: 'Опис зображення (alt)', en: 'Image description (alt)' },
      admin: {
        description: {
          uk: 'Що зображено — для Google та людей з порушенням зору.',
          en: 'What is shown — for Google and visually impaired visitors.',
        },
      },
    },
  ],
}
