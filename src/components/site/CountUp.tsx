'use client'

import React, { useEffect, useRef, useState } from 'react'

/**
 * «120+», «15 000», «8 закладів» → анімація від 0 до числа, коли елемент з’являється на екрані.
 * Роки («2011»), дроби й співвідношення («24/7», «4,8», «1.5») показуються як є — їх рахувати немає сенсу.
 * Сервер і браузер без JavaScript завжди показують справжнє значення.
 */
const parse = (value: string) => {
  // число з групуванням тисяч пробілами («1 200», «250 000») або просто цифри; решта — префікс/суфікс
  const m = value.match(/^(\D*?)(\d{1,3}(?:[  ]\d{3})+|\d+)([\s\S]*)$/)
  if (!m) return null
  const [, prefix, digits, suffix] = m
  const target = Number(digits.replace(/\D/g, ''))
  if (!target || target > 1e9) return null
  if (/^(1[89]|20)\d\d$/.test(digits) && !prefix && !/^\s*\+/.test(suffix)) return null // рік
  if (/^[/.,:\d]/.test(suffix)) return null // 24/7, 4,8, 1.5, 10:00
  return { prefix, suffix, target, grouped: /[  ]/.test(digits) }
}

export const CountUp: React.FC<{ value?: string | null }> = ({ value }) => {
  const text = value ?? ''
  const ref = useRef<HTMLSpanElement>(null)
  // кадр анімації прив’язаний до значення, для якого рахувався: нове значення
  // (наприклад, після збереження в Live Preview) одразу показується як є
  const [frame, setFrame] = useState<{ of: string; text: string } | null>(null)
  const setFrameText = (t: string | null) => setFrame(t === null ? null : { of: text, text: t })

  useEffect(() => {
    const el = ref.current
    const parsed = parse(text)
    if (!el || !parsed) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight && rect.bottom > 0) return // уже на екрані — не блимаємо

    const { prefix, suffix, target, grouped } = parsed
    const format = (n: number) => {
      const s = String(n)
      return prefix + (grouped ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : s) + suffix
    }
    let raf = 0
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        const start = performance.now()
        const duration = 1400
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration)
          const eased = 1 - Math.pow(1 - p, 3)
          if (p < 1) {
            setFrameText(format(Math.round(target * eased)))
            raf = requestAnimationFrame(tick)
          } else setFrameText(null)
        }
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.4 },
    )
    // друк сторінки — одразу справжні числа
    const finish = () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      setFrameText(null)
    }
    raf = requestAnimationFrame(() => setFrameText(format(0)))
    observer.observe(el)
    window.addEventListener('beforeprint', finish)
    return () => {
      window.removeEventListener('beforeprint', finish)
      observer.disconnect()
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFrameText стабільний за змістом
  }, [text])

  return (
    <span ref={ref}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{frame && frame.of === text ? frame.text : text}</span>
    </span>
  )
}
