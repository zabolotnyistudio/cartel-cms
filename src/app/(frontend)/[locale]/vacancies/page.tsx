import { hasText } from '@payloadcms/richtext-lexical/shared'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { RESUME_MAX_MB } from '../../../../collections/Resumes'
import { ApplicationForm } from '../../../../components/site/ApplicationForm'
import { hasRecruiter, RecruiterContacts } from '../../../../components/site/blocks/data'
import { SiteRichText } from '../../../../components/site/SiteRichText'
import { PreviewBar } from '../../../../components/site/PreviewBar'
import { RenderBlocks } from '../../../../components/site/RenderBlocks'
import { isLocale, t } from '../../../../lib/i18n'
import { getOwnSeo, getPageBySlug, getSiteContext, getSiteSettings } from '../../../../lib/payload'
import { buildMetadata, descriptionFromBlocks, firstBlockHasH1, firstBlockImage } from '../../../../lib/seo'

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ preview?: string; vacancy?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const ctx = await getSiteContext(locale, (await searchParams).preview)
  const page = await getPageBySlug(ctx, 'vacancies')
  return buildMetadata({
    seo: await getOwnSeo(ctx, 'pages', page),
    fallbackTitle: page?.title || t(locale).nav.vacancies,
    fallbackDescription: descriptionFromBlocks(page?.layout),
    fallbackImage: firstBlockImage(page?.layout),
    locale,
    path: '/vacancies',
  })
}

export default async function VacanciesPage({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const { preview, vacancy } = await searchParams
  const ctx = await getSiteContext(locale, preview)
  const d = t(locale)

  const [page, settings, vacancies] = await Promise.all([
    getPageBySlug(ctx, 'vacancies'),
    getSiteSettings(ctx),
    // Права гостя: Payload поверне лише вакансії зі статусом «Активна»
    ctx.payload.find({
      collection: 'vacancies',
      locale,
      overrideAccess: false,
      user: null,
      sort: '-createdAt',
      limit: 100,
      depth: 1,
    }),
  ])
  const hasHero = firstBlockHasH1(page?.layout)

  return (
    <>
      {!hasHero && (
        <section className="section container page-title">
          <h1>{page?.title || d.nav.vacancies}</h1>
        </section>
      )}
      {page && <RenderBlocks blocks={page.layout} ctx={ctx} pageTitle={page.title} />}

      <section className="section container" id="list">
        <h2 className="section__title">{d.vacancies.title}</h2>
        {vacancies.docs.length === 0 && <p className="muted">{d.vacancies.empty}</p>}
        <div className="vacancies" data-testid="vacancies-list">
          {vacancies.docs.map((v) => (
            <details key={v.id} className="vacancy" id={`vacancy-${v.id}`}>
              <summary>
                <span className="vacancy__title">{v.title}</span>
                {v.location && <span className="muted">{v.location}</span>}
              </summary>
              <div className="vacancy__body">
                {v.description && <p className="pre-line">{v.description}</p>}
                {hasText(v.responsibilities as never) && (
                  <>
                    <h3 className="h4">{d.vacancies.responsibilities}</h3>
                    <SiteRichText data={v.responsibilities} locale={locale} />
                  </>
                )}
                {hasText(v.requirements as never) && (
                  <>
                    <h3 className="h4">{d.vacancies.requirements}</h3>
                    <SiteRichText data={v.requirements} locale={locale} />
                  </>
                )}
                {hasText(v.conditions as never) && (
                  <>
                    <h3 className="h4">{d.vacancies.conditions}</h3>
                    <SiteRichText data={v.conditions} locale={locale} />
                  </>
                )}
                <a className="btn btn--dark" href={`?vacancy=${v.id}#apply`}>
                  {d.vacancies.apply}
                </a>{' '}
                <Link className="link-arrow vacancy__link" href={`/${locale}/vacancies/${v.id}`}>
                  {d.vacancyLink} →
                </Link>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className={`section container apply ${hasRecruiter(settings) ? '' : 'apply--single'}`} id="apply">
        <div>
          <h2 className="section__title">{d.form.title}</h2>
          <ApplicationForm
            locale={locale}
            vacancies={vacancies.docs.map((v) => ({ id: v.id, title: v.title }))}
            defaultVacancy={vacancy}
            maxMB={RESUME_MAX_MB}
          />
        </div>
        {hasRecruiter(settings) && (
          <aside>
            <h2 className="h3">{d.vacancies.recruiter}</h2>
            <RecruiterContacts settings={settings} locale={locale} />
          </aside>
        )}
      </section>
      <PreviewBar ctx={ctx} />
    </>
  )
}
