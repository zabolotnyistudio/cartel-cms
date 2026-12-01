'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'

type Item = { src: string; alt: string }

/**
 * Перегляд галереї на весь екран: клік по фото, стрілки ← →, Esc, свайп на телефоні.
 * Посилання в галереї лишаються звичайними <a>, тож без JavaScript фото відкривається в новій вкладці.
 */
type Labels = { prev: string; next: string; close: string }

export const Lightbox: React.FC<{ children: React.ReactNode; className?: string; label?: string; labels?: Labels }> = ({
  children,
  className,
  label = 'Gallery',
  labels = { prev: 'Previous photo', next: 'Next photo', close: 'Close' },
}) => {
  const wrap = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [items, setItems] = useState<Item[]>([])
  const [index, setIndex] = useState(0)
  const touchX = useRef<number | null>(null)

  const collect = () =>
    Array.from(wrap.current?.querySelectorAll<HTMLAnchorElement>('a[data-lightbox]') ?? []).map((a) => ({
      src: a.href,
      alt: a.querySelector('img')?.alt ?? '',
    }))

  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-lightbox]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    const list = collect()
    const i = list.findIndex((it) => it.src === a.href)
    if (i < 0 || !dialog.current?.showModal) return
    e.preventDefault()
    setItems(list)
    setIndex(i)
    dialog.current.showModal()
  }

  const go = useCallback((delta: number) => setIndex((i) => (items.length ? (i + delta + items.length) % items.length : 0)), [items.length])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    d.addEventListener('keydown', onKey)
    return () => d.removeEventListener('keydown', onKey)
  }, [go])

  const item = items[index]
  return (
    <div ref={wrap} className={className} onClick={onClick}>
      {children}
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={label}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
          touchX.current = null
        }}
      >
        {item && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.src} alt={item.alt} className="lightbox__img" />
        )}
        <div className="lightbox__bar">
          <span className="lightbox__count" aria-live="polite">
            {index + 1} / {items.length}
          </span>
          {items.length > 1 && (
            <>
              <button type="button" className="lightbox__btn" onClick={() => go(-1)} aria-label={labels.prev}>
                <span aria-hidden>←</span>
              </button>
              <button type="button" className="lightbox__btn" onClick={() => go(1)} aria-label={labels.next}>
                <span aria-hidden>→</span>
              </button>
            </>
          )}
          <button type="button" className="lightbox__btn" onClick={() => dialog.current?.close()} aria-label={labels.close} autoFocus>
            <span aria-hidden>✕</span>
          </button>
        </div>
      </dialog>
    </div>
  )
}
