import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { GalleryGrid } from '../../../../../components/site/blocks/basic'
import { JsonLd } from '../../../../../components/site/JsonLd'
import { MediaView } from '../../../../../components/site/MediaView'
import { SiteRichText } from '../../../../../components/site/SiteRichText'
import { PreviewBar } from '../../../../../components/site/PreviewBar'
import { isLocale, t } from '../../../../../lib/i18n'
import { getBrandBySlug, getOwnSeo, getSiteContext } from '../../../../../lib/payload'
import { buildMetadata } from '../../../../../lib/seo'
import { brandLd } from '../../../../../lib/structuredData'
import { asMedia, socialName, telHref } from '../../../../../lib/utils'

type Props = {
  params: Promise<{ locale: string; slug: string }>
  searchParams: Promise<{ preview?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const brand = await getBrandBySlug(ctx, slug)
  if (!brand) return {}
  return buildMetadata({
    seo: await getOwnSeo(ctx, 'brands', brand),
    fallbackTitle: brand.name,
    fallbackDescription: brand.cardDescription,
    fallbackImage: asMedia(brand.heroMedia) && !asMedia(brand.heroMedia)?.mimeType?.startsWith('video/') ? brand.heroMedia : brand.gallery?.[0],
    locale,
    path: `/brands/${slug}`,
  })
}

const osmEmbed = (lat: number, lng: number) => {
  const d = 0.006
  const bbox = [lng - d, lat - d, lng + d, lat + d].map((n) => n.toFixed(6)).join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const brand = await getBrandBySlug(ctx, slug)
  if (!brand) notFound()
  const d = t(locale)
  const gallery = (brand.gallery || []).map(asMedia).filter(Boolean)
  const info = (brand.mainInfo || []).filter((r) => r.label?.trim() || r.value?.trim())
  const hasMap = typeof brand.lat === 'number' && typeof brand.lng === 'number'
  const showMenu = brand.category === 'restaurants' && brand.menuUrl
  const showReception = brand.category === 'hotels' && brand.receptionPhone
  const hasButtons = brand.websiteUrl || showMenu || brand.bookingUrl || showReception
  // Мобільна панель: «Зателефонувати» + бронювання (або меню для ресторану)
  const callPhone = (brand.category === 'hotels' && brand.receptionPhone) || brand.phone
  const primaryAction = brand.bookingUrl
    ? { href: brand.bookingUrl, label: d.brand.booking }
    : showMenu
      ? { href: brand.menuUrl!, label: d.brand.menu }
      : brand.websiteUrl
        ? { href: brand.websiteUrl, label: d.brand.website }
        : null
  const hasContacts = brand.address || brand.phone || brand.email || brand.socials?.length || brand.mapsUrl

  return (
    <>
      <section className={`hero hero--brand ${asMedia(brand.heroMedia) ? '' : 'hero--plain'}`}>
        <MediaView media={brand.heroMedia} className="hero__media" background priority />
        <div className="hero__overlay" />
        <div className="container hero__content">
          <Link href={`/${locale}/brands`} className="hero__back">
            {d.brand.back}
          </Link>
          <div className="eyebrow">{d.categories[brand.category]}</div>
          <h1>{brand.name}</h1>
          {brand.cardDescription && <p className="hero__sub">{brand.cardDescription}</p>}
        </div>
      </section>

      {hasButtons && (
        <section className="container brand-buttons">
          {brand.bookingUrl && (
            <a className="btn btn--dark" href={brand.bookingUrl} target="_blank" rel="noopener noreferrer">
              {d.brand.booking}
            </a>
          )}
          {brand.websiteUrl && (
            <a className="btn btn--outline" href={brand.websiteUrl} target="_blank" rel="noopener noreferrer">
              {d.brand.website}
            </a>
          )}
          {showMenu && (
            <a className="btn btn--outline" href={brand.menuUrl!} target="_blank" rel="noopener noreferrer">
              {d.brand.menu}
            </a>
          )}
          {showReception && (
            <a className="btn btn--outline" href={telHref(brand.receptionPhone!)}>
              {d.brand.reception}: {brand.receptionPhone}
            </a>
          )}
        </section>
      )}

      <section className="section container brand-main">
        <div className="brand-main__text">
          <SiteRichText data={brand.description} locale={locale} />
        </div>
        {info.length > 0 && (
          <aside className="brand-info">
            <h2 className="h3">{d.brand.info}</h2>
            <dl>
              {info.map((row) => (
                <div key={row.id}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        )}
      </section>

      {gallery.length > 0 && (
        <section className="section container">
          <h2 className="section__title">{d.brand.gallery}</h2>
          <GalleryGrid images={gallery} label={`${d.brand.gallery}: ${brand.name}`} locale={locale} />
        </section>
      )}

      {(hasContacts || hasMap) && (
        <section className="section container brand-contacts">
          <div>
            <h2 className="section__title">{d.brand.contacts}</h2>
            <div className="contact-list">
              {brand.address && (
                <span>
                  <span className="muted">{d.brand.address}</span> {brand.address}
                </span>
              )}
              {brand.phone && (
                <a href={telHref(brand.phone)} data-testid="brand-phone">
                  <span className="muted">{d.brand.phone}</span> {brand.phone}
                </a>
              )}
              {brand.email && (
                <a href={`mailto:${brand.email}`}>
                  <span className="muted">Email</span> {brand.email}
                </a>
              )}
              {brand.mapsUrl && (
                <a href={brand.mapsUrl} target="_blank" rel="noopener noreferrer">
                  {d.brand.openMap} ↗
                </a>
              )}
            </div>
            {!!brand.socials?.length && (
              <div className="socials">
                {brand.socials.map((s) => (
                  <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer">
                    {socialName(s.network, s.url)}
                  </a>
                ))}
              </div>
            )}
          </div>
          {hasMap && (
            <div>
              <iframe
                className="map"
                title={`${d.brand.map}: ${brand.name}`}
                src={osmEmbed(brand.lat!, brand.lng!)}
                loading="lazy"
              />
              <a
                className="muted small"
                href={`https://www.openstreetmap.org/?mlat=${brand.lat}&mlon=${brand.lng}#map=16/${brand.lat}/${brand.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {d.brand.bigMap} ↗
              </a>
            </div>
          )}
        </section>
      )}

      {(callPhone || primaryAction) && (
        <nav className="action-bar" aria-label={d.brand.contacts}>
          {callPhone && <a href={telHref(callPhone)}>{d.call}</a>}
          {primaryAction && (
            <a href={primaryAction.href} target="_blank" rel="noopener noreferrer">
              {primaryAction.label}
            </a>
          )}
        </nav>
      )}
      <JsonLd data={brandLd(brand, locale)} />
      <PreviewBar ctx={ctx} />
    </>
  )
}
