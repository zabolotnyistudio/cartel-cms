'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

const close = () => {
  const toggle = document.getElementById('nav-toggle') as HTMLInputElement | null
  if (toggle) toggle.checked = false
}

/** Закриває мобільне меню після переходу і при натисканні будь-якого посилання в шапці (навіть на поточну сторінку) */
export const NavCloser = () => {
  const pathname = usePathname()
  useEffect(close, [pathname])
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('.header a')) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [])
  return null
}
