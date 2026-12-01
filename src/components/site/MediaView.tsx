import React from 'react'

import type { Media } from '../../payload-types'
import { asMedia, isVideo, mediaURL } from '../../lib/utils'

type Props = {
  media: unknown
  size?: 'card' | 'large' | 'original'
  className?: string
  /** для відео: автоплей без звуку (фон hero) */
  background?: boolean
  priority?: boolean
  alt?: string
}

/** Фото або відео з медіатеки. Враховує фокус-точку, яку маркетолог ставить в адмінці. */
export const MediaView: React.FC<Props> = ({ media, size = 'large', className, background, priority, alt }) => {
  const m: Media | null = asMedia(media)
  if (!m) return null
  const objectPosition =
    typeof m.focalX === 'number' && typeof m.focalY === 'number' ? `${m.focalX}% ${m.focalY}%` : undefined

  if (isVideo(m)) {
    return (
      <video
        className={className}
        src={m.url ?? undefined}
        style={{ objectPosition }}
        {...((alt ?? m.alt) ? { 'aria-label': alt ?? m.alt ?? undefined } : background ? { 'aria-hidden': true } : {})}
        {...(background ? { autoPlay: true, muted: true, loop: true, playsInline: true } : { controls: true })}
        preload="metadata"
      />
    )
  }

  const srcSet = [m.sizes?.card, m.sizes?.large]
    .filter((s): s is NonNullable<typeof s> => Boolean(s?.url && s.width))
    .map((s) => `${s.url} ${s.width}w`)
  // Оригінал — лише якщо немає великої копії (оригінал може важити десятки мегабайт)
  if (m.url && m.width && !m.sizes?.large?.url) srcSet.push(`${m.url} ${m.width}w`)

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={mediaURL(m, size)}
      srcSet={srcSet.length ? srcSet.join(', ') : undefined}
      sizes={size === 'card' ? '(max-width: 700px) 100vw, 33vw' : '100vw'}
      alt={alt ?? m.alt ?? ''}
      width={m.width ?? undefined}
      height={m.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding={priority ? 'sync' : 'async'}
      style={{ objectPosition }}
    />
  )
}
