import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { PreviewBar } from '../../../../components/site/PreviewBar'
import { RenderBlocks } from '../../../../components/site/RenderBlocks'
import { isLocale } from '../../../../lib/i18n'
import { getOwnSeo, getPageBySlug, getSiteContext } from '../../../../lib/payload'
import { buildMetadata, descriptionFromBlocks, firstBlockHasH1, firstBlockImage } from '../../../../lib/seo'

type Props = {
  params: Promise<{ locale: string; slug: string }>
  searchParams: Promise<{ preview?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const page = await getPageBySlug(ctx, slug)
  if (!page) return {}
  return buildMetadata({
    seo: await getOwnSeo(ctx, 'pages', page),
    fallbackTitle: page.title,
    fallbackDescription: descriptionFromBlocks(page.layout),
    fallbackImage: firstBlockImage(page.layout),
    locale,
    path: `/${slug}`,
  })
}

export default async function Page({ params, searchParams }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const { preview } = await searchParams
  if (slug === 'home') redirect(`/${locale}${preview === '1' ? '?preview=1' : ''}`)
  const ctx = await getSiteContext(locale, preview)
  const page = await getPageBySlug(ctx, slug)
  if (!page) notFound()
  return (
    <>
      {!firstBlockHasH1(page.layout) && (
        <section className="section container page-title">
          <h1>{page.title}</h1>
        </section>
      )}
      <RenderBlocks blocks={page.layout} ctx={ctx} pageTitle={page.title} />
      <PreviewBar ctx={ctx} />
    </>
  )
}
