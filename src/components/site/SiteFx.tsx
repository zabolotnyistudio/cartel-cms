'use client'

import { useEffect } from 'react'

const REVEAL = [
  '.section__title',
  '.lead',
  '.text-image__text',
  '.text-image__media',
  '.card',
  '.stat',
  '.quote',
  '.person',
  '.event',
  '.gallery__item',
  '.investment__body',
  '.cta__inner',
  '.vacancy',
  '.brand-info',
  '.contacts-company',
  '.form',
]
  .map((s) => `main ${s}`)
  .join(',')

/**
 * Дрібні ефекти сайту без залежностей:
 * - шапка стає непрозорою після прокрутки (атрибут data-scrolled на <html>);
 * - блоки нижче першого екрана плавно з’являються, коли до них доходить прокрутка (один раз).
 * Без JavaScript або з налаштуванням «зменшити рух» усе показується одразу.
 */
export const SiteFx = () => {
  useEffect(() => {
    const root = document.documentElement
    const onScroll = () => root.toggleAttribute('data-scrolled', window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const main = document.querySelector('main')
    if (!main || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add('is-in')
          io.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    const scan = () => {
      main.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.classList.contains('is-in')) return
        if (el.classList.contains('reveal')) {
          io.observe(el) // уже прихований попереднім запуском ефекту — лише стежимо знову
          return
        }
        // те, що вже видно на екрані, не ховаємо — без «блимання» при завантаженні
        if (el.getBoundingClientRect().top < window.innerHeight) return
        const index = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0
        el.style.setProperty('--reveal-delay', `${(index % 4) * 0.09}s`)
        el.classList.add('reveal')
        io.observe(el)
      })
    }
    scan()
    // нові блоки (перехід між сторінками, оновлення превʼю в адмінці)
    const mo = new MutationObserver(scan)
    mo.observe(main, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
  return null
}
