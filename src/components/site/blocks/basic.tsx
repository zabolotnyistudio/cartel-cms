import React from 'react'

import type {
  CardsBlock,
  CTABlock,
  GalleryBlock,
  HeroBlock,
  LargeImageBlock,
  QuotesBlock,
  SignatureEventsBlock,
  StatsBlock,
  TeamBlock,
  TextImageBlock,
  VideoBlock,
} from '../../../payload-types'
import { t } from '../../../lib/i18n'
import { asMedia, isExternal, isVideo, localizeHref, mediaURL, videoEmbedURL } from '../../../lib/utils'
import { hasText } from '@payloadcms/richtext-lexical/shared'

import { CountUp } from '../CountUp'
import { Lightbox } from '../Lightbox'
import { MediaView } from '../MediaView'
import { SiteRichText } from '../SiteRichText'

type WithLocale<T> = T & { locale: string }

export const Button: React.FC<{ text?: string | null; href?: string | null; locale: string; variant?: 'light' | 'dark' }> = ({
  text,
  href,
  locale,
  variant = 'dark',
}) => {
  if (!text || !href) return null
  const url = localizeHref(href, locale)
  return (
    <a
      className={`btn btn--${variant}`}
      href={url}
      {...(isExternal(url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {text}
    </a>
  )
}

const Heading: React.FC<{ text?: string | null; as?: 'h1' | 'h2' }> = ({ text, as: Tag = 'h2' }) =>
  text ? <Tag className="section__title">{text}</Tag> : null

const VideoEmbed: React.FC<{ url?: string | null; title?: string | null }> = ({ url, title }) => {
  const embed = videoEmbedURL(url)
  if (!embed) return url ? <a href={url}>{url}</a> : null
  return (
    <div className="video-embed">
      <iframe
        src={embed}
        title={title || 'Video'}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}

export const Hero: React.FC<WithLocale<HeroBlock> & { isFirst?: boolean; pageTitle?: string | null }> = ({
  media,
  heading,
  subheading,
  buttonText,
  buttonLink,
  fullHeight,
  locale,
  isFirst,
  pageTitle,
}) => (
  <section className={`hero ${fullHeight ? 'hero--full' : ''} ${asMedia(media) ? '' : 'hero--plain'}`}>
    <MediaView media={media} className="hero__media" background priority />
    <div className="hero__overlay" />
    <div className="container hero__content">
      {heading && (isFirst ? <h1>{heading}</h1> : <h2 className="hero__h">{heading}</h2>)}
      {!heading && isFirst && pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
      {subheading && <p className="hero__sub pre-line">{subheading}</p>}
      <Button text={buttonText} href={buttonLink} locale={locale} variant="light" />
    </div>
    {fullHeight && isFirst && (
      <>
        <a href="#hero-end" className="hero__scroll">
          {t(locale).scroll}
        </a>
        <span id="hero-end" style={{ position: 'absolute', bottom: 0, scrollMarginTop: 'var(--header-h)' }} aria-hidden />
      </>
    )}
  </section>
)

export const TextImage: React.FC<WithLocale<TextImageBlock>> = ({
  heading,
  text,
  image,
  imagePosition,
  buttonText,
  buttonLink,
  locale,
}) => {
  if (!heading && !hasText(text as never) && !asMedia(image) && !(buttonText && buttonLink)) return null
  return (
  <section className="section container">
    <div className={`text-image ${imagePosition === 'left' ? 'text-image--left' : ''} ${asMedia(image) ? '' : 'text-image--noimg'}`}>
      <div className="text-image__text">
        <Heading text={heading} />
        <SiteRichText data={text} locale={locale} />
        <Button text={buttonText} href={buttonLink} locale={locale} />
      </div>
      {asMedia(image) && (
        <div className="text-image__media">
          <MediaView media={image} size="large" />
        </div>
      )}
    </div>
  </section>
  )
}

export const LargeImage: React.FC<WithLocale<LargeImageBlock>> = ({ media, caption, fullWidth }) =>
  !asMedia(media) ? null : (
  <section className={`section ${fullWidth ? '' : 'container'}`}>
    <figure className="large-image">
      <MediaView media={media} size="large" background />
      {caption && <figcaption className={`muted ${fullWidth ? 'container' : ''}`}>{caption}</figcaption>}
    </figure>
  </section>
  )

/** Сітка фото з переглядом на весь екран */
export const GalleryGrid: React.FC<{ images: unknown[] | null | undefined; label?: string | null; locale: string }> = ({ images, label, locale }) => {
  const labels = t(locale).lightbox
  const list = (images || []).map(asMedia).filter(Boolean)
  if (!list.length) return null
  return (
    <Lightbox label={label || 'Gallery'} labels={labels}>
      <div className="gallery">
        {list.map((m, i) =>
          isVideo(m) ? (
            // відео грає прямо в сітці, без переглядача фото
            <div key={m!.id} className="gallery__item gallery__item--video">
              <MediaView media={m} />
            </div>
          ) : (
            <a
              key={m!.id}
              href={mediaURL(m, 'large')}
              target="_blank"
              rel="noopener noreferrer"
              className="gallery__item"
              data-lightbox
            >
              <MediaView media={m} size={i === 0 && (list.length === 5 || list.length === 7 || list.length === 1) ? 'large' : 'card'} />
            </a>
          ),
        )}
      </div>
    </Lightbox>
  )
}

export const Gallery: React.FC<WithLocale<GalleryBlock>> = ({ heading, images, locale }) => {
  if (!(images || []).map(asMedia).some(Boolean)) return null
  return (
    <section className="section container">
      <Heading text={heading} />
      <GalleryGrid images={images} label={heading} locale={locale} />
    </section>
  )
}

export const Cards: React.FC<WithLocale<CardsBlock>> = ({ heading, intro, items, columns, locale }) => {
  const list = (items || []).filter((i) => asMedia(i.image) || i.title || i.text || i.link)
  if (!list.length && !heading && !intro) return null
  return (
    <section className="section container">
      <Heading text={heading} />
      {intro && <p className="lead pre-line">{intro}</p>}
      {list.length > 0 && (
        <div className={`grid grid--${columns || '3'}`}>
          {list.map((item) => {
            const href = item.link ? localizeHref(item.link, locale) : null
            return (
              <article key={item.id} className="card">
                {asMedia(item.image) && (
                  <div className="card__media">
                    <MediaView media={item.image} size="card" />
                  </div>
                )}
                <div className="card__body">
                  {item.title && <h3>{item.title}</h3>}
                  {item.text && <p className="muted pre-line">{item.text}</p>}
                  {href && (
                    <a className="link-arrow" href={href} {...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                      {item.linkText || t(locale).brand.more} →
                    </a>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export const Stats: React.FC<WithLocale<StatsBlock>> = ({ heading, items }) => (
  <section className="section section--tinted">
    <div className="container">
      <Heading text={heading} />
      <div className="stats">
        {(items || []).filter((i) => i.value).map((item) => (
          <div key={item.id} className="stat">
            <div className="stat__value">
              <CountUp value={item.value} />
            </div>
            <div className="stat__label">{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  </section>
)

export const Quotes: React.FC<WithLocale<QuotesBlock>> = ({ heading, items }) => (
  <section className="section container">
    <Heading text={heading} />
    <div className="quotes">
      {(items || [])
        .filter((i) => i.quote?.trim())
        .map((item) => (
          <figure key={item.id} className="quote">
            <blockquote className="pre-line">“{item.quote}”</blockquote>
            {(item.author || item.role) && (
              <figcaption>
                {asMedia(item.photo) && <MediaView media={item.photo} size="card" className="quote__photo" />}
                <span>
                  {item.author && <b>{item.author}</b>}
                  {item.role && <span className="muted">{item.author ? ' — ' : ''}{item.role}</span>}
                </span>
              </figcaption>
            )}
          </figure>
        ))}
    </div>
  </section>
)

export const Video: React.FC<WithLocale<VideoBlock>> = ({ heading, source, url, file, poster, caption }) => (
  <section className="section container">
    <Heading text={heading} />
    {source === 'file' ? (
      asMedia(file) &&
      (isVideo(asMedia(file)) ? (
        <video className="video-file" src={asMedia(file)!.url ?? undefined} poster={mediaURL(asMedia(poster), 'large')} controls preload="metadata" />
      ) : (
        <MediaView media={file} size="large" />
      ))
    ) : (
      <VideoEmbed url={url} title={heading} />
    )}
    {caption && <p className="muted pre-line">{caption}</p>}
  </section>
)

export const CTA: React.FC<WithLocale<CTABlock>> = ({ heading, text, buttonText, buttonLink, background, locale }) => (
  <section className={`cta ${asMedia(background) ? 'cta--image' : ''}`}>
    <MediaView media={background} className="cta__bg" background />
    <div className="container cta__inner">
      {heading && <h2>{heading}</h2>}
      {text && <p className="pre-line">{text}</p>}
      <Button text={buttonText} href={buttonLink} locale={locale} variant={asMedia(background) ? 'light' : 'dark'} />
    </div>
  </section>
)

export const Team: React.FC<WithLocale<TeamBlock>> = ({ heading, intro, members }) => (
  <section className="section container">
    <Heading text={heading} />
    {intro && <p className="lead pre-line">{intro}</p>}
    <div className="grid grid--4">
      {(members || []).filter((m) => m.name || asMedia(m.photo)).map((m) => (
        <article key={m.id} className="person">
          {asMedia(m.photo) && (
            <div className="person__photo">
              <MediaView media={m.photo} size="card" />
            </div>
          )}
          {m.name && <h3>{m.name}</h3>}
          {m.position && <div className="muted">{m.position}</div>}
          {m.bio && <p className="pre-line">{m.bio}</p>}
        </article>
      ))}
    </div>
  </section>
)

export const SignatureEvents: React.FC<WithLocale<SignatureEventsBlock>> = ({ heading, intro, events, locale }) => (
  <section className="section container">
    <Heading text={heading} />
    {intro && <p className="lead pre-line">{intro}</p>}
    <div className="events">
      {(events || []).map((e) => {
        const imgs = (e.images || []).map(asMedia).filter(Boolean)
        return (
          <article key={e.id} className={`event ${imgs.length ? '' : 'event--noimg'}`}>
            {imgs.length > 0 && (
              <Lightbox label={e.title || 'Event'} className="event__media" labels={t(locale).lightbox}>
                {imgs.map((m) => (
                  <a key={m!.id} href={mediaURL(m, 'large')} target="_blank" rel="noopener noreferrer" className="event__photo" data-lightbox>
                    <MediaView media={m} size="card" />
                  </a>
                ))}
              </Lightbox>
            )}
            <div className="event__text">
              {e.date && <div className="eyebrow">{e.date}</div>}
              {e.title && <h3>{e.title}</h3>}
              {e.description && <p className="muted pre-line">{e.description}</p>}
              {e.videoUrl && <VideoEmbed url={e.videoUrl} title={e.title} />}
            </div>
          </article>
        )
      })}
    </div>
  </section>
)
