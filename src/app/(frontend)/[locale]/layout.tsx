import type { Metadata, Viewport } from 'next'
import { Cormorant_Garamond, Manrope } from 'next/font/google'
import React from 'react'

import { Analytics } from '../../../components/site/Analytics'
import { Footer } from '../../../components/site/Footer'
import { Header } from '../../../components/site/Header'
import { JsonLd } from '../../../components/site/JsonLd'
import { SiteFx } from '../../../components/site/SiteFx'
import { t, toLocale } from '../../../lib/i18n'
import { getPublishedPageSlugs, getSiteContext, getSiteSettings } from '../../../lib/payload'
import { organizationLd } from '../../../lib/structuredData'
import { isNoIndex, publicSiteURL } from '../../../utilities/publicURL'
import '../styles.css'

export const dynamic = 'force-dynamic'

// Шрифти завантажуються під час збирання і віддаються з нашого ж сервера (без запитів до Google у відвідувачів).
// Попередньо завантажуємо лише потрібне для першого екрана; курсив (цитати) — за потреби.
const serif = Cormorant_Garamond({
  subsets: ['latin', 'cyrillic'],
  weight: ['300', '400'],
  variable: '--font-serif',
  display: 'swap',
})
const serifItalic = Cormorant_Garamond({
  subsets: ['latin', 'cyrillic'],
  weight: '400',
  style: 'italic',
  variable: '--font-serif-italic',
  display: 'swap',
  preload: false,
})
const sans = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--font-sans', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(publicSiteURL()),
  title: { default: 'CARTEL', template: '%s — CARTEL' },
  description: 'CARTEL — ресторани, готелі та SPA (демо)',
  // Тестовий домен не індексуємо: NEXT_PUBLIC_NOINDEX=true
  robots: isNoIndex() ? { index: false, follow: false } : undefined,
}

export const viewport: Viewport = {
  themeColor: '#14120f',
  width: 'device-width',
  initialScale: 1,
}

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale: localeParam } = await params
  const locale = toLocale(localeParam)
  const ctx = await getSiteContext(locale)
  const settings = await getSiteSettings(ctx).catch(() => null)
  const published = await getPublishedPageSlugs(ctx).catch(() => null)
  return (
    <html lang={locale} data-scroll-behavior="smooth" className={`${serif.variable} ${serifItalic.variable} ${sans.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          {t(locale).skip}
        </a>
        <Header locale={locale} published={published} />
        <main id="main">{children}</main>
        <Footer locale={locale} settings={settings} published={published} />
        <SiteFx />
        <JsonLd data={organizationLd(settings, locale)} />
        <Analytics settings={settings} />
      </body>
    </html>
  )
}
