import type { PayloadRequest } from 'payload'

import { hasPublicSiteURL, publicSiteURL } from './publicURL'

/** Базова адреса сайту: з SITE_URL (див. publicURL.ts), а якщо не задано — з заголовків запиту. */
export const getSiteURL = (req?: PayloadRequest): string => {
  if (hasPublicSiteURL()) return publicSiteURL()
  const host = req?.headers?.get('x-forwarded-host') || req?.headers?.get('host')
  if (host) {
    const proto = req?.headers?.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')
    return `${proto}://${host}`
  }
  return 'http://localhost:3000'
}

type PreviewArgs = {
  data: Record<string, unknown>
  locale?: { code: string } | string
  req: PayloadRequest
}

const localeCode = (locale: PreviewArgs['locale']) =>
  (typeof locale === 'string' ? locale : locale?.code) || 'uk'

/** Адреса сторінки на сайті для live preview / кнопки «Переглянути». */
export const pagePreviewURL = ({ data, locale, req }: PreviewArgs) => {
  const slug = typeof data?.slug === 'string' ? data.slug : ''
  const path = !slug || slug === 'home' ? '' : `/${slug}`
  return `${getSiteURL(req)}/${localeCode(locale)}${path}?preview=1`
}

export const brandPreviewURL = ({ data, locale, req }: PreviewArgs) => {
  const slug = typeof data?.slug === 'string' ? data.slug : ''
  return `${getSiteURL(req)}/${localeCode(locale)}/brands${slug ? `/${slug}` : ''}?preview=1`
}

export const investmentPreviewURL = ({ locale, req }: PreviewArgs) =>
  `${getSiteURL(req)}/${localeCode(locale)}/investments?preview=1`

export const livePreviewBreakpoints = [
  { label: 'Mobile', name: 'mobile', width: 390, height: 844 },
  { label: 'Tablet', name: 'tablet', width: 820, height: 1180 },
  { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
]
