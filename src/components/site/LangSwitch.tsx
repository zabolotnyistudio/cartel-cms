'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React from 'react'

/** Перемикач UA / EN: відкриває ту саму сторінку іншою мовою */
export const LangSwitch: React.FC<{ locale: string }> = ({ locale }) => {
  const pathname = usePathname() || `/${locale}`
  const search = useSearchParams()?.toString()
  const swap = (target: string) => {
    const rest = pathname.replace(/^\/(uk|en)(?=\/|$)/, '')
    return `/${target}${rest}${search ? `?${search}` : ''}`
  }
  return (
    <div className="lang" aria-label="Language">
      <Link href={swap('uk')} className={locale === 'uk' ? 'active' : ''} hrefLang="uk">
        UA
      </Link>
      <span aria-hidden>/</span>
      <Link href={swap('en')} className={locale === 'en' ? 'active' : ''} hrefLang="en">
        EN
      </Link>
    </div>
  )
}
