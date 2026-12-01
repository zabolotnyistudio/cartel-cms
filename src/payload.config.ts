import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { LinkFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { uk } from '@payloadcms/translations/languages/uk'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Applications } from './collections/Applications'
import { Brands } from './collections/Brands'
import { Inquiries } from './collections/Inquiries'
import { Investments } from './collections/Investments'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Redirects } from './collections/Redirects'
import { Resumes } from './collections/Resumes'
import { ensureDefaultRoles, Roles } from './collections/Roles'
import { Users } from './collections/Users'
import { Vacancies } from './collections/Vacancies'
import { SiteSettings } from './globals/SiteSettings'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const databaseURL = process.env.DATABASE_URL || 'file:./cartel.db'

/**
 * БД обирається однією змінною DATABASE_URL:
 *   postgres://user:pass@host:5432/db  → PostgreSQL (продакшн)
 *   file:./cartel.db                   → SQLite (локальна розробка без Postgres)
 */
const db = databaseURL.startsWith('file:')
  ? sqliteAdapter({ client: { url: databaseURL } })
  : postgresAdapter({
      pool: { connectionString: databaseURL },
      // У продакшні схема БД створюється/оновлюється міграціями з src/migrations при старті
      prodMigrations: migrations,
    })

const email = process.env.SMTP_HOST
  ? nodemailerAdapter({
      defaultFromAddress: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@cartel.demo',
      defaultFromName: process.env.SMTP_FROM_NAME || 'CARTEL',
      transportOptions: {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      },
    })
  : undefined

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' — CARTEL CMS',
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/icon.svg' }],
    },
    dateFormat: 'dd.MM.yyyy HH:mm',
    components: {
      graphics: {
        Logo: '/components/admin/Brand#Logo',
        Icon: '/components/admin/Brand#Icon',
      },
      beforeDashboard: ['/components/admin/Welcome#Welcome'],
      // Кнопка «Вийти» з підписом внизу бічної панелі (замість маленької іконки)
      logout: { Button: '/components/admin/LogoutButton#LogoutButton' },
    },
  },
  collections: [Pages, Brands, Investments, Media, Inquiries, Vacancies, Applications, Resumes, Users, Roles, Redirects],
  // У порожній базі створюємо стандартні ролі (Адміністратор, Маркетинг, HR)
  onInit: async (payload) => {
    await ensureDefaultRoles(payload).catch((err) => payload.logger.error({ err, msg: 'Не вдалося створити стандартні ролі' }))
  },
  globals: [SiteSettings],
  localization: {
    locales: [
      { code: 'uk', label: 'Українська' },
      { code: 'en', label: 'English' },
    ],
    defaultLocale: 'uk',
    fallback: true,
  },
  i18n: {
    supportedLanguages: { uk, en },
    fallbackLanguage: 'uk',
  },
  // Rich text: без «Зв’язку з документом» (сайт не вміє його показувати); внутрішні посилання — на сторінки та бренди
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter((f) => !['relationship', 'link'].includes(f.key)),
      LinkFeature({ enabledCollections: ['pages', 'brands'] }),
    ],
  }),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db,
  email,
  sharp,
  upload: {
    limits: {
      // Загальний ліміт для медіатеки (відео); резюме окремо обмежені 8 МБ
      fileSize: 200 * 1024 * 1024,
    },
  },
  plugins: [
    // Тут можна підключити @payloadcms/storage-s3 для зберігання медіа в S3 / Cloudflare R2
  ],
})
