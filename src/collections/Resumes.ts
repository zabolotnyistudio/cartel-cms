import path from 'path'
import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'
import { fileURLToPath } from 'url'

import { editAccess, readAccess } from '../access'
import { notFoundIfMissing } from '../utilities/uploadHandlers'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const RESUME_MAX_BYTES = 8 * 1024 * 1024

export const RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
]

export const RESUME_EXTENSIONS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']

/**
 * Файли резюме кандидатів. Зберігаються окремо від публічної медіатеки
 * (папка private/resumes), відкрити файл можуть лише адміністратор і HR.
 */
export const Resumes: CollectionConfig = {
  slug: 'resumes',
  labels: {
    singular: { uk: 'Резюме', en: 'Resume' },
    plural: { uk: 'Резюме', en: 'Resumes' },
  },
  admin: {
    hidden: true,
    group: 'HR',
  },
  access: {
    read: readAccess('applications'),
    create: editAccess('applications'),
    update: editAccess('applications'),
    delete: editAccess('applications'),
  },
  hooks: {
    beforeOperation: [
      ({ args, operation }) => {
        if ((operation === 'create' || operation === 'update') && args.req?.file) {
          if (args.req.file.size > RESUME_MAX_BYTES) {
            throw new APIError('Файл завеликий (максимум 8 МБ). File is too large (max 8 MB).', 400, null, true)
          }
        }
        return args
      },
    ],
  },
  upload: {
    staticDir: process.env.RESUMES_DIR || path.resolve(dirname, '../../private/resumes'),
    // Старий формат .doc за вмістом визначається як application/x-cfb, тому дозволяємо і його
    mimeTypes: [...RESUME_MIME_TYPES, 'application/x-cfb'],
    handlers: [notFoundIfMissing],
  },
  fields: [],
}
