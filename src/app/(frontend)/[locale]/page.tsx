import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { PreviewBar } from '../../../components/site/PreviewBar'
import { RenderBlocks } from '../../../components/site/RenderBlocks'
import { isLocale } from '../../../lib/i18n'
import { getOwnSeo, getPageBySlug, getSiteContext } from '../../../lib/payload'
import { buildMetadata, descriptionFromBlocks, firstBlockHasH1, firstBlockImage } from '../../../lib/seo'

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ preview?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const page = await getPageBySlug(ctx, 'home')
  return buildMetadata({
    seo: await getOwnSeo(ctx, 'pages', page),
    fallbackTitle: page?.title,
    fallbackDescription: descriptionFromBlocks(page?.layout),
    fallbackImage: firstBlockImage(page?.layout),
    locale,
    path: '',
  })
}

export default async function HomePage({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const page = await getPageBySlug(ctx, 'home')
  if (!page) notFound()
  return (
    <>
      {!firstBlockHasH1(page.layout) && <h1 className="sr-only">{page.title}</h1>}
      <RenderBlocks blocks={page.layout} ctx={ctx} pageTitle={page.title} />
      <PreviewBar ctx={ctx} />
    </>
  )
}
