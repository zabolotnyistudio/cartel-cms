import type { Media } from '../payload-types'
import { publicSiteURL } from '../utilities/publicURL'

/** «/brands» → «/uk/brands»; зовнішні посилання, mailto:, tel: — без змін. */
export const localizeHref = (href: string | null | undefined, locale: string): string => {
  if (!href) return '#'
  const value = href.trim()
  if (!value.startsWith('/') || value.startsWith('//')) return value
  if (/^\/(uk|en)(\/|$|\?|#)/.test(value) || /^\/(api|admin)(\/|$)/.test(value)) return value
  return value === '/' ? `/${locale}` : `/${locale}${value}`
}

export const isExternal = (href: string) => /^https?:\/\//i.test(href)

/** Телефон для посилання tel: (лише + і цифри) */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** Значення upload-поля може бути id (якщо не розгорнуто) або документом */
export const asMedia = (value: unknown): Media | null =>
  value && typeof value === 'object' && 'url' in (value as Media) ? (value as Media) : null

export const isVideo = (media: Media | null | undefined) => Boolean(media?.mimeType?.startsWith('video/'))

export const mediaURL = (media: Media | null | undefined, size: 'card' | 'large' | 'original' = 'large') => {
  if (!media) return undefined
  if (size !== 'original') {
    const sized = media.sizes?.[size]?.url
    if (sized) return sized
  }
  return media.url ?? undefined
}

export const absoluteURL = (path?: string | null) => {
  if (!path) return undefined
  if (/^https?:\/\//.test(path)) return path
  const base = publicSiteURL()
  return `${base}${path}`
}

/** «90», «1m30s», «30s», «1h2m3s» → секунди */
const parseStart = (t: string | null) => {
  if (!t) return 0
  if (/^\d+$/.test(t)) return Number(t)
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0
}

/**
 * YouTube / Vimeo → адреса для iframe. Розуміє всі поширені формати посилань:
 * watch?v=, youtu.be/, shorts/, live/, embed/, параметр часу ?t=; vimeo.com/123, канали, приватні посилання з хешем.
 */
export const videoEmbedURL = (raw?: string | null): string | null => {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m)\./, '').toLowerCase()
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(host) || host === 'youtu.be') {
    const id =
      host === 'youtu.be'
        ? url.pathname.split('/')[1]
        : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/)?.[1]
    if (!id || !/^[\w-]{6,}$/.test(id)) return null
    const start = parseStart(url.searchParams.get('t') || url.searchParams.get('start'))
    return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    const idx = parts.findIndex((p) => /^\d{5,}$/.test(p))
    if (idx < 0) return null
    const hash = url.searchParams.get('h') || (parts[idx + 1] && /^[a-z0-9]+$/i.test(parts[idx + 1]) ? parts[idx + 1] : '')
    return `https://player.vimeo.com/video/${parts[idx]}${hash ? `?h=${hash}` : ''}${url.hash || ''}`
  }
  return null
}

export const socialLabel: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  other: 'Link',
}

/** Підпис соцмережі; для «Інше» — домен посилання (example.com), а не англійське «Link» */
export const socialName = (network: string, url?: string | null) => {
  if (network !== 'other' && socialLabel[network]) return socialLabel[network]
  try {
    return new URL(url || '').hostname.replace(/^www\./, '')
  } catch {
    return socialLabel.other
  }
}

/** Режим попереднього перегляду: посилання між сторінками зберігають ?preview=1 */
export const withPreview = (href: string, draft?: boolean) =>
  draft ? `${href}${href.includes('?') ? '&' : '?'}preview=1` : href

/** «@name», «name», «t.me/name», «https://www.instagram.com/name/» → лише нікнейм */
const handle = (v: string, hosts: RegExp) =>
  v
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(hosts, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')

/** @name / t.me/name / https://… → повне посилання */
export const telegramHref = (v: string) => `https://t.me/${handle(v, /^(t\.me|telegram\.me|telegram\.dog)\//i)}`
export const instagramHref = (v: string) => `https://instagram.com/${handle(v, /^instagram\.com\//i)}`
export const viberHref = (v: string) => `viber://chat?number=${encodeURIComponent(v.replace(/[^\d+]/g, ''))}`
