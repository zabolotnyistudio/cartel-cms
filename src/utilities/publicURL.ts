/**
 * Публічна адреса сайту (без «/» наприкінці) — для canonical, sitemap, Open Graph, листів.
 *
 * SITE_URL читається під час роботи сервера, тож домен можна змінити без перезбирання образу.
 * RENDER_EXTERNAL_URL (Render) і VERCEL_PROJECT_PRODUCTION_URL (Vercel) хостинг підставляє сам.
 * NEXT_PUBLIC_SITE_URL — старий спосіб:
 * Next.js вбудовує його значення у збірку, тому він лишається тільки запасним варіантом.
 */
const hostingURL = () =>
  process.env.RENDER_EXTERNAL_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')

export const publicSiteURL = (): string =>
  (process.env.SITE_URL || hostingURL() || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Тестовий сайт не індексується пошуковиками: NOINDEX=true (читається під час роботи сервера) */
export const isNoIndex = (): boolean => process.env.NOINDEX === 'true' || process.env.NEXT_PUBLIC_NOINDEX === 'true'

/** Чи задано адресу сайту явно (інакше її можна взяти із заголовків запиту) */
export const hasPublicSiteURL = (): boolean =>
  Boolean(process.env.SITE_URL || hostingURL() || process.env.NEXT_PUBLIC_SITE_URL)
