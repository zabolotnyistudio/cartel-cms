'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

/** Пункти меню з позначкою поточного розділу */
export const NavLinks: React.FC<{ locale: string; items: { href: string; label: string }[] }> = ({ locale, items }) => {
  const pathname = usePathname() || ''
  return (
    <>
      {items.map((item) => {
        const href = `/${locale}${item.href}`
        const active = pathname === href || pathname.startsWith(`${href}/`)
        return (
          <Link key={item.href} href={href} aria-current={active ? 'page' : undefined}>
            {item.label}
          </Link>
        )
      })}
    </>
  )
}
