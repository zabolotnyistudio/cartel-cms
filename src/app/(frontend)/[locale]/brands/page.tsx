import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { BrandCard } from '../../../../components/site/blocks/data'
import { BrandsMap, type MapPoint } from '../../../../components/site/BrandsMap'
import { PreviewBar } from '../../../../components/site/PreviewBar'
import { RenderBlocks } from '../../../../components/site/RenderBlocks'
import { isLocale, t } from '../../../../lib/i18n'
import { withPreview } from '../../../../lib/utils'
import { mapColors } from '../../../../lib/mapColors'
import { getBrands, getOwnSeo, getPageBySlug, getSiteContext } from '../../../../lib/payload'
import { buildMetadata, descriptionFromBlocks, firstBlockHasH1, firstBlockImage } from '../../../../lib/seo'

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ preview?: string; category?: string }>
}

const categories = ['all', 'restaurants', 'hotels', 'spa'] as const

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const page = await getPageBySlug(ctx, 'brands')
  return buildMetadata({
    seo: await getOwnSeo(ctx, 'pages', page),
    fallbackTitle: page?.title || t(locale).nav.brands,
    fallbackDescription: descriptionFromBlocks(page?.layout),
    fallbackImage: firstBlockImage(page?.layout),
    locale,
    path: '/brands',
  })
}

export default async function BrandsPage({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const { preview, category: rawCategory } = await searchParams
  const category = categories.includes(rawCategory as (typeof categories)[number]) ? rawCategory! : 'all'
  const ctx = await getSiteContext(locale, preview)
  const d = t(locale)
  const [page, brands] = await Promise.all([getPageBySlug(ctx, 'brands'), getBrands(ctx, category)])
  const hasHero = firstBlockHasH1(page?.layout)

  const points: MapPoint[] = brands
    .filter((b) => typeof b.lat === 'number' && typeof b.lng === 'number')
    .map((b) => ({ id: b.id, name: b.name, lat: b.lat!, lng: b.lng!, category: b.category, href: withPreview(`/${locale}/brands/${b.slug}`, ctx.draft) }))

  const qs = (c: string) => {
    const p = new URLSearchParams()
    if (c !== 'all') p.set('category', c)
    if (preview === '1') p.set('preview', '1')
    const s = p.toString()
    return s ? `?${s}` : ''
  }

  return (
    <>
      {!hasHero && (
        <section className="section container page-title">
          <h1>{page?.title || d.nav.brands}</h1>
        </section>
      )}
      {page && <RenderBlocks blocks={page.layout} ctx={ctx} pageTitle={page.title} />}
      <section className="section container">
        <nav className="tabs" aria-label={d.nav.brands}>
          {categories.map((c) => (
            <Link key={c} href={`/${locale}/brands${qs(c)}`} className={c === category ? 'active' : ''} scroll={false}>
              {d.categories[c]}
            </Link>
          ))}
        </nav>
        {brands.length ? (
          <div className="grid grid--3">
            {brands.map((b) => (
              <BrandCard key={b.id} brand={b} locale={locale} draft={ctx.draft} />
            ))}
          </div>
        ) : (
          <p className="muted">{d.brand.empty}</p>
        )}
      </section>
      {points.length > 0 && (
        <section className="section container">
          <h2 className="section__title">{d.brand.map}</h2>
          <div className="map-legend">
            {(['restaurants', 'hotels', 'spa'] as const)
              .filter((c) => points.some((p) => p.category === c))
              .map((c) => (
                <span key={c} style={{ '--dot': mapColors[c] } as React.CSSProperties}>
                  {d.categories[c]}
                </span>
              ))}
          </div>
          <BrandsMap points={points} label={d.mapLabel} />
        </section>
      )}
      <PreviewBar ctx={ctx} />
    </>
  )
}
