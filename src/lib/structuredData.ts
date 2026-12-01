import type { Brand, SiteSetting, Vacancy } from '../payload-types'
import { publicSiteURL } from '../utilities/publicURL'
import { absoluteURL, asMedia, mediaURL } from './utils'

/**
 * Структуровані дані schema.org. Google використовує їх для розширених результатів:
 * картка організації, заклади з адресою й телефоном, вакансії в Google Jobs.
 */

const siteURL = publicSiteURL

/** Текст із rich text (Lexical) — для описів у структурованих даних */
export const richTextToPlain = (value: unknown): string => {
  const out: string[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const n = node as { type?: string; text?: string; children?: unknown[]; root?: unknown }
    if (n.root) return walk(n.root)
    if (typeof n.text === 'string') out.push(n.text)
    n.children?.forEach(walk)
    if (n.type === 'paragraph' || n.type === 'listitem' || n.type === 'heading') out.push('\n')
  }
  walk(value)
  return out
    .join('')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

const postalAddress = (text: string) => ({ '@type': 'PostalAddress', streetAddress: text, addressCountry: 'UA' })

export const organizationLd = (settings: SiteSetting | null, locale: string) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'CARTEL',
  url: `${siteURL()}/${locale}`,
  logo: `${siteURL()}/icon.svg`,
  ...(settings?.email ? { email: settings.email } : {}),
  ...(settings?.phone ? { telephone: settings.phone } : {}),
  ...(settings?.officeAddress ? { address: postalAddress(settings.officeAddress) } : {}),
  ...(settings?.socials?.length ? { sameAs: settings.socials.map((s) => s.url) } : {}),
})

const brandType: Record<Brand['category'], string> = {
  restaurants: 'Restaurant',
  hotels: 'Hotel',
  spa: 'DaySpa',
}

export const brandLd = (brand: Brand, locale: string) => {
  const image = asMedia(brand.heroMedia)
  const url = `${siteURL()}/${locale}/brands/${brand.slug}`
  return [
    {
      '@context': 'https://schema.org',
      '@type': brandType[brand.category] ?? 'LocalBusiness',
      name: brand.name,
      url,
      ...(brand.cardDescription ? { description: brand.cardDescription } : {}),
      ...(image && !image.mimeType?.startsWith('video/') ? { image: absoluteURL(mediaURL(image, 'large')) } : {}),
      ...(brand.address ? { address: postalAddress(brand.address) } : {}),
      ...(brand.phone ? { telephone: brand.phone } : {}),
      ...(brand.email ? { email: brand.email } : {}),
      ...(typeof brand.lat === 'number' && typeof brand.lng === 'number'
        ? { geo: { '@type': 'GeoCoordinates', latitude: brand.lat, longitude: brand.lng } }
        : {}),
      ...(brand.category === 'restaurants' && brand.menuUrl ? { hasMenu: brand.menuUrl } : {}),
      ...(brand.socials?.length || brand.websiteUrl
        ? { sameAs: [brand.websiteUrl, ...(brand.socials ?? []).map((s) => s.url)].filter(Boolean) }
        : {}),
      parentOrganization: { '@type': 'Organization', name: 'CARTEL', url: `${siteURL()}/${locale}` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'CARTEL', item: `${siteURL()}/${locale}` },
        { '@type': 'ListItem', position: 2, name: locale === 'uk' ? 'Наші бренди' : 'Our brands', item: `${siteURL()}/${locale}/brands` },
        { '@type': 'ListItem', position: 3, name: brand.name, item: url },
      ],
    },
  ]
}

/** Вакансія для Google Jobs (на окремій сторінці вакансії — цього вимагає Google) */
export const vacancyLd = (v: Vacancy, locale: string) => vacanciesLd([v], locale)[0]

const vacanciesLd = (vacancies: Vacancy[], locale: string) =>
  vacancies.map((v) => {
    const parts = [
      v.description,
      richTextToPlain(v.responsibilities),
      richTextToPlain(v.requirements),
      richTextToPlain(v.conditions),
    ].filter(Boolean)
    return {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: v.title,
      description: parts.join('\n\n').replace(/\n/g, '<br>') || v.title,
      datePosted: v.createdAt,
      url: `${siteURL()}/${locale}/vacancies/${v.id}`,
      hiringOrganization: { '@type': 'Organization', name: 'CARTEL', sameAs: `${siteURL()}/${locale}` },
      jobLocation: {
        '@type': 'Place',
        address: { '@type': 'PostalAddress', addressLocality: v.location || 'Ukraine', addressCountry: 'UA' },
      },
      directApply: true,
    }
  })
