import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { canPreviewSite } from '../access'
import type { User } from '../payload-types'
import { toLocale, type Locale } from './i18n'

export type SiteContext = {
  payload: Payload
  locale: Locale
  /** true — показуємо чернетки (тільки для авторизованих редакторів з ?preview=1) */
  draft: boolean
  /** користувач для перевірки доступів; null — запит як гість */
  user: User | null
}

export const getPayloadClient = cache(async () => getPayload({ config }))

/**
 * Контекст запиту сайту. Усі запити до Payload виконуються з overrideAccess: false,
 * тобто з тими самими правами, що й у гостя (або редактора в режимі превью).
 */
export const getSiteContext = cache(async (localeParam: string, preview?: string | string[]): Promise<SiteContext> => {
  const payload = await getPayloadClient()
  const locale = toLocale(localeParam)
  if (preview !== '1') return { payload, locale, draft: false, user: null }

  const { user } = await payload.auth({ headers: await headers() })
  // Чернетки на сайті бачить той, хто має доступ хоча б до одного розділу контенту.
  // Далі кожен запит перевіряється правами саме цього користувача (overrideAccess: false).
  const canPreview = canPreviewSite(user)
  return { payload, locale, draft: canPreview, user: canPreview ? (user as User) : null }
})

export const getSiteSettings = cache(async (ctx: SiteContext) =>
  ctx.payload.findGlobal({ slug: 'site-settings', locale: ctx.locale, depth: 1, overrideAccess: false, user: ctx.user }),
)

export const getPageBySlug = cache(async (ctx: SiteContext, slug: string) => {
  const res = await ctx.payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    locale: ctx.locale,
    draft: ctx.draft,
    overrideAccess: false,
    user: ctx.user,
    limit: 1,
    depth: 2,
  })
  return res.docs[0] ?? null
})

export const getBrands = cache(async (ctx: SiteContext, category?: string, limit = 1000) => {
  const res = await ctx.payload.find({
    collection: 'brands',
    where: category && category !== 'all' ? { category: { equals: category } } : {},
    locale: ctx.locale,
    draft: ctx.draft,
    overrideAccess: false,
    user: ctx.user,
    sort: ['order', 'name'],
    limit,
    depth: 1,
  })
  return res.docs
})

export const getBrandBySlug = cache(async (ctx: SiteContext, slug: string) => {
  const res = await ctx.payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    locale: ctx.locale,
    draft: ctx.draft,
    overrideAccess: false,
    user: ctx.user,
    limit: 1,
    depth: 1,
  })
  return res.docs[0] ?? null
})

/**
 * SEO-поля документа саме для поточної мови, без підстановки української.
 * Якщо англійський SEO-заголовок не заповнено, має використовуватись англійська назва сторінки
 * (як обіцяє підказка в адмінці), а не український SEO-заголовок.
 */
export const getOwnSeo = cache(
  async (ctx: SiteContext, collection: 'pages' | 'brands', doc: { id: number | string; seo?: unknown } | null | undefined) => {
    if (!doc) return null
    if (ctx.locale === 'uk') return (doc.seo as SeoFields) ?? null // мова за замовчуванням — підстановки немає
    const own = await ctx.payload
      .findByID({
        collection,
        id: doc.id,
        locale: ctx.locale,
        fallbackLocale: false,
        draft: ctx.draft,
        overrideAccess: false,
        user: ctx.user,
        depth: 1,
        select: { seo: true },
      })
      .catch(() => null)
    return ((own as { seo?: SeoFields } | null)?.seo ?? null) as SeoFields | null
  },
)

type SeoFields = { title?: string | null; description?: string | null; image?: unknown }

/** Адреси опублікованих сторінок — щоб меню не вело на сторінку, зняту з публікації */
export const getPublishedPageSlugs = cache(async (ctx: SiteContext): Promise<Set<string>> => {
  const res = await ctx.payload
    .find({
      collection: 'pages',
      overrideAccess: false,
      user: null,
      depth: 0,
      pagination: false,
      select: { slug: true },
    })
    .catch(() => null)
  return new Set((res?.docs ?? []).map((d) => d.slug).filter((s): s is string => Boolean(s)))
})
