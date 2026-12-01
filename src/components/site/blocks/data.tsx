import Link from 'next/link'
import React from 'react'

import type { Brand, BrandsBlock, ContactsBlock, Investment, InvestmentBlock, SiteSetting } from '../../../payload-types'
import { t } from '../../../lib/i18n'
import { getBrands, getSiteSettings, type SiteContext } from '../../../lib/payload'
import { instagramHref, socialName, telegramHref, telHref, viberHref, withPreview } from '../../../lib/utils'
import { MediaView } from '../MediaView'
import { Button } from './basic'

export const BrandCard: React.FC<{ brand: Brand; locale: string; draft?: boolean }> = ({ brand, locale, draft }) => (
  <Link href={withPreview(`/${locale}/brands/${brand.slug}`, draft)} className="card brand-card">
    <div className="card__media">
      <MediaView media={brand.heroMedia} size="card" background />
    </div>
    <div className="card__body">
      <div className="eyebrow">{t(locale).categories[brand.category]}</div>
      <h3>{brand.name}</h3>
      {brand.cardDescription && <p className="muted">{brand.cardDescription}</p>}
    </div>
  </Link>
)

export const BrandsSection: React.FC<BrandsBlock & { ctx: SiteContext }> = async ({
  heading,
  intro,
  category,
  limit,
  buttonText,
  buttonLink,
  ctx,
}) => {
  const brands = await getBrands(ctx, category ?? 'all', limit || 6)
  if (!brands.length) return null // жодного опублікованого бренду в категорії — секцію не показуємо
  return (
    <section className="section container">
      {heading && <h2 className="section__title">{heading}</h2>}
      {intro && <p className="lead">{intro}</p>}
      <div className="grid grid--3">
        {brands.map((b) => (
          <BrandCard key={b.id} brand={b} locale={ctx.locale} draft={ctx.draft} />
        ))}
      </div>
      {buttonText && buttonLink && (
        <div className="section__more">
          <Button text={buttonText} href={buttonLink} locale={ctx.locale} />
        </div>
      )}
    </section>
  )
}

export const InvestmentCard: React.FC<{ project: Investment; locale: string }> = ({ project, locale }) => (
  <article className="investment">
    <div className="investment__media">
      <MediaView media={project.media} size="large" background />
    </div>
    <div className="investment__body">
      <h3>{project.title}</h3>
      {project.description && <p>{project.description}</p>}
      {project.buttonUrl && (
        <a className="btn btn--light" href={project.buttonUrl} target="_blank" rel="noopener noreferrer">
          {project.buttonText || t(locale).projectSite}
        </a>
      )}
    </div>
  </article>
)

export const InvestmentSection: React.FC<InvestmentBlock & { ctx: SiteContext }> = async ({ heading, projects, ctx }) => {
  let list: Investment[]
  const selected = (projects || []).filter((p): p is Investment => typeof p === 'object' && p !== null)
  if (projects?.length) {
    // Обрані вручну проєкти (неопубліковані Payload сам відфільтрує за правами доступу)
    list = selected
  } else {
    const res = await ctx.payload.find({
      collection: 'investments',
      locale: ctx.locale,
      draft: ctx.draft,
      overrideAccess: false,
      user: ctx.user,
      sort: ['order', '-createdAt'],
      pagination: false,
      depth: 1,
    })
    list = res.docs
  }
  if (!list.length) return null
  return (
    <section className="section container">
      {heading && <h2 className="section__title">{heading}</h2>}
      <div className="investments">
        {list.map((p) => (
          <InvestmentCard key={p.id} project={p} locale={ctx.locale} />
        ))}
      </div>
    </section>
  )
}

export const hasRecruiter = (settings: SiteSetting | null | undefined) => {
  const r = settings?.recruiter
  return Boolean(r && (r.phone || r.telegram || r.instagram || r.viber))
}

export const RecruiterContacts: React.FC<{ settings: SiteSetting | null; locale: string }> = ({ settings, locale }) => {
  const r = settings?.recruiter
  if (!r || !hasRecruiter(settings)) return null
  return (
    <div className="contact-list">
      {r.phone && (
        <a href={telHref(r.phone)}>
          <span className="muted">{t(locale).brand.phone}</span> {r.phone}
        </a>
      )}
      {r.telegram && (
        <a href={telegramHref(r.telegram)} target="_blank" rel="noopener noreferrer">
          <span className="muted">Telegram</span> {r.telegram}
        </a>
      )}
      {r.instagram && (
        <a href={instagramHref(r.instagram)} target="_blank" rel="noopener noreferrer">
          <span className="muted">Instagram</span> {r.instagram}
        </a>
      )}
      {r.viber && (
        <a href={viberHref(r.viber)}>
          <span className="muted">Viber</span> {r.viber}
        </a>
      )}
    </div>
  )
}

export const ContactsSection: React.FC<ContactsBlock & { ctx: SiteContext }> = async ({
  heading,
  showCompany,
  showBrands,
  showRecruiter,
  ctx,
}) => {
  const d = t(ctx.locale)
  const settings = await getSiteSettings(ctx)
  const brands = showBrands ? await getBrands(ctx) : []
  return (
    <section className="section container">
      {heading && <h2 className="section__title">{heading}</h2>}
      {showCompany && settings && (settings.phone || settings.email || settings.officeAddress || settings.socials?.length) && (
        <div className="contacts-company">
          <h3>{d.contacts.company}</h3>
          <div className="contact-list">
            {settings.phone && (
              <a href={telHref(settings.phone)}>
                <span className="muted">{d.contacts.phone}</span> {settings.phone}
              </a>
            )}
            {settings.email && (
              <a href={`mailto:${settings.email}`}>
                <span className="muted">Email</span> {settings.email}
              </a>
            )}
            {settings.officeAddress && (
              <span>
                <span className="muted">{d.contacts.office}</span>{' '}
                {settings.officeMapsUrl ? (
                  <a href={settings.officeMapsUrl} target="_blank" rel="noopener noreferrer">
                    {settings.officeAddress}
                  </a>
                ) : (
                  settings.officeAddress
                )}
              </span>
            )}
          </div>
          {!!settings.socials?.length && (
            <div className="socials">
              {settings.socials.map((s) => (
                <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer">
                  {socialName(s.network, s.url)}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
      {showRecruiter && hasRecruiter(settings) && (
        <div className="contacts-company">
          <h3>{d.contacts.recruiter}</h3>
          <RecruiterContacts settings={settings} locale={ctx.locale} />
        </div>
      )}
      {showBrands && brands.length > 0 && (
        <div className="contacts-venues">
          <h3>{d.contacts.venues}</h3>
          <div className="table-wrap">
            <table className="table" data-testid="venues-table">
              <thead>
                <tr>
                  <th>{d.contacts.name}</th>
                  <th>{d.contacts.category}</th>
                  <th>{d.contacts.address}</th>
                  <th>{d.contacts.phone}</th>
                  <th>{d.contacts.links}</th>
                </tr>
              </thead>
              <tbody>
                {brands.map((b) => (
                  <tr key={b.id}>
                    <td data-label={d.contacts.name}>
                      <Link href={withPreview(`/${ctx.locale}/brands/${b.slug}`, ctx.draft)}>{b.name}</Link>
                    </td>
                    <td data-label={d.contacts.category}>{d.categories[b.category]}</td>
                    <td data-label={d.contacts.address}>{b.address}</td>
                    <td data-label={d.contacts.phone}>{b.phone && <a href={telHref(b.phone)}>{b.phone}</a>}</td>
                    <td data-label={d.contacts.links} className="table__links">
                      {b.mapsUrl && (
                        <a href={b.mapsUrl} target="_blank" rel="noopener noreferrer">
                          {d.brand.map}
                        </a>
                      )}
                      <Link href={withPreview(`/${ctx.locale}/brands/${b.slug}`, ctx.draft)}>{d.brand.page}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
