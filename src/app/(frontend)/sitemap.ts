import type { MetadataRoute } from 'next'

import { getPayloadClient } from '../../lib/payload'
import { locales } from '../../lib/i18n'
import { publicSiteURL } from '../../utilities/publicURL'

export const dynamic = 'force-dynamic'

/** /sitemap.xml — усі опубліковані сторінки та бренди обома мовами */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicSiteURL()
  const payload = await getPayloadClient()
  const [pages, brands, vacancies] = await Promise.all([
    payload.find({ collection: 'pages', limit: 500, depth: 0, overrideAccess: false, select: { slug: true, updatedAt: true } }),
    payload.find({ collection: 'brands', limit: 500, depth: 0, overrideAccess: false, select: { slug: true, updatedAt: true } }),
    // з правами гостя — лише активні вакансії
    payload.find({ collection: 'vacancies', limit: 500, depth: 0, overrideAccess: false, select: { updatedAt: true } }),
  ])
  const paths: { path: string; updatedAt?: string }[] = [
    ...pages.docs.map((p) => ({ path: p.slug === 'home' ? '' : `/${p.slug}`, updatedAt: p.updatedAt })),
    ...brands.docs.map((b) => ({ path: `/brands/${b.slug}`, updatedAt: b.updatedAt })),
    ...vacancies.docs.map((v) => ({ path: `/vacancies/${v.id}`, updatedAt: v.updatedAt })),
  ]
  if (!paths.some((p) => p.path === '/brands')) paths.push({ path: '/brands' })
  if (!paths.some((p) => p.path === '/vacancies')) paths.push({ path: '/vacancies' })
  return paths.flatMap(({ path, updatedAt }) =>
    locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      lastModified: updatedAt ? new Date(updatedAt) : undefined,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])) },
    })),
  )
}
