import { hasText } from '@payloadcms/richtext-lexical/shared'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { JsonLd } from '../../../../../components/site/JsonLd'
import { SiteRichText } from '../../../../../components/site/SiteRichText'
import { isLocale, t } from '../../../../../lib/i18n'
import { getSiteContext } from '../../../../../lib/payload'
import { buildMetadata } from '../../../../../lib/seo'
import { vacancyLd } from '../../../../../lib/structuredData'

type Props = { params: Promise<{ locale: string; id: string }> }

/** Вакансія з правами гостя: Payload поверне її, лише якщо статус «Активна» */
const getVacancy = async (locale: string, id: string) => {
  if (!/^\d+$/.test(id)) return null
  const ctx = await getSiteContext(locale)
  const res = await ctx.payload
    .find({ collection: 'vacancies', where: { id: { equals: Number(id) } }, locale: ctx.locale, overrideAccess: false, user: null, limit: 1, depth: 1 })
    .catch(() => null)
  return res?.docs[0] ?? null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params
  if (!isLocale(locale)) return {}
  const v = await getVacancy(locale, id)
  if (!v) return {}
  return buildMetadata({
    seo: null,
    fallbackTitle: v.location ? `${v.title} — ${v.location}` : v.title,
    fallbackDescription: v.description?.replace(/\s+/g, ' ').slice(0, 160),
    locale,
    path: `/vacancies/${v.id}`,
  })
}

/** Окрема сторінка вакансії: на неї можна дати посилання, і саме її Google показує в пошуку вакансій */
export default async function VacancyPage({ params }: Props) {
  const { locale, id } = await params
  if (!isLocale(locale)) notFound()
  const v = await getVacancy(locale, id)
  if (!v) notFound()
  const d = t(locale)
  const sections = [
    [d.vacancies.responsibilities, v.responsibilities],
    [d.vacancies.requirements, v.requirements],
    [d.vacancies.conditions, v.conditions],
  ] as const
  return (
    <>
      <section className="section container vacancy-page">
        <Link href={`/${locale}/vacancies`} className="link-arrow">
          {d.allVacancies}
        </Link>
        {v.location && <div className="eyebrow" style={{ marginTop: 32 }}>{v.location}</div>}
        <h1>{v.title}</h1>
        {v.description && <p className="lead pre-line">{v.description}</p>}
        {sections.map(
          ([title, data]) =>
            hasText(data as never) && (
              <React.Fragment key={title}>
                <h2 className="h3">{title}</h2>
                <SiteRichText data={data} locale={locale} />
              </React.Fragment>
            ),
        )}
        <a className="btn btn--dark" href={`/${locale}/vacancies?vacancy=${v.id}#apply`}>
          {d.vacancies.apply}
        </a>
      </section>
      <JsonLd data={vacancyLd(v, locale)} />
    </>
  )
}
