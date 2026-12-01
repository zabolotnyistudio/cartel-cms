import type { Metadata } from 'next'

import type { Media } from '../payload-types'
import { absoluteURL, asMedia, isVideo, mediaURL } from './utils'

/** Лише зображення (не відео) */
const asImage = (value: unknown): Media | null => {
  const m = asMedia(value)
  return m && !isVideo(m) ? m : null
}

type SEO = { title?: string | null; description?: string | null; image?: unknown } | null | undefined

/** Метадані сторінки з SEO-полів документа (title, description, картинка для соцмереж). */
export const buildMetadata = ({
  seo,
  fallbackTitle,
  fallbackDescription,
  fallbackImage,
  locale,
  path,
}: {
  seo: SEO
  fallbackTitle?: string | null
  fallbackDescription?: string | null
  fallbackImage?: unknown
  locale: string
  path: string
}): Metadata => {
  const title = seo?.title || fallbackTitle || 'CARTEL'
  const description = seo?.description || fallbackDescription || undefined
  const image: Media | null = asImage(seo?.image) || asImage(fallbackImage)
  // Для соцмереж — JPEG/PNG-оригінал (не всі соцмережі приймають WebP), якщо він не завеликий
  const ogSize =
    image?.filesize && image.filesize < 5 * 1024 * 1024 && /^image\/(jpeg|png)$/.test(image.mimeType ?? '') ? 'original' : 'large'
  const imageURL = image ? absoluteURL(mediaURL(image, ogSize)) : undefined
  const other = locale === 'uk' ? 'en' : 'uk'
  return {
    title: seo?.title ? { absolute: seo.title } : title,
    ...(description ? { description } : {}),
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { [locale]: `/${locale}${path}`, [other]: `/${other}${path}` },
    },
    openGraph: {
      title,
      description,
      type: 'website',
      locale: locale === 'uk' ? 'uk_UA' : 'en_US',
      url: `/${locale}${path}`,
      siteName: 'CARTEL',
      images: imageURL ? [{ url: imageURL, alt: image?.alt || title }] : undefined,
    },
  }
}

/** Перше фото серед видимих блоків сторінки — запасне прев'ю для соцмереж (приховані блоки й відео пропускаємо) */
export const firstBlockImage = (layout: unknown): unknown => {
  if (!Array.isArray(layout)) return null
  for (const block of layout) {
    if (!block || block.hidden) continue
    const candidates = [block.media, block.image, block.background, block.poster, ...(Array.isArray(block.images) ? block.images : [])]
    for (const c of candidates) if (asImage(c)) return c
    for (const item of Array.isArray(block.items) ? block.items : []) if (asImage(item?.image)) return item.image
  }
  return null
}

/**
 * Чи дає перший видимий блок сторінці заголовок h1. Hero на першому місці завжди його дає:
 * свій заголовок або, якщо він порожній, приховану назву сторінки (для Google і скрінрідерів).
 */
export const firstBlockHasH1 = (layout: unknown): boolean => {
  if (!Array.isArray(layout)) return false
  const first = layout.find((b) => b && !b.hidden)
  return first?.blockType === 'hero'
}

/** Короткий опис для Google з текстів сторінки, якщо SEO-опис не заповнено */
export const descriptionFromBlocks = (layout: unknown): string | undefined => {
  if (!Array.isArray(layout)) return undefined
  for (const block of layout) {
    if (!block || block.hidden) continue
    const text = block.subheading || block.intro || block.text
    if (typeof text === 'string' && text.trim()) return text.replace(/\s+/g, ' ').trim().slice(0, 160)
  }
  return undefined
}
