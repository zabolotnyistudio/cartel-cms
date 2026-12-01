import Link from 'next/link'
import React, { Suspense } from 'react'

import { t, visibleNavItems } from '../../lib/i18n'
import { LangSwitch } from './LangSwitch'
import { NavCloser } from './NavCloser'
import { NavLinks } from './NavLinks'

export const Header: React.FC<{ locale: string; published?: Set<string> | null }> = ({ locale, published }) => {
  const d = t(locale)
  return (
    <header className="header">
      <NavCloser />
      <div className="container header__inner">
        <Link href={`/${locale}`} className="logo" aria-label="CARTEL">
          CARTEL
        </Link>
        <input type="checkbox" id="nav-toggle" className="nav-toggle" aria-label={d.menu} />
        <label htmlFor="nav-toggle" className="nav-burger" aria-hidden title={d.menu}>
          <span />
          <span />
        </label>
        <nav className="nav">
          <NavLinks locale={locale} items={visibleNavItems(published).map((item) => ({ href: item.href, label: d.nav[item.key] }))} />
          <Suspense fallback={null}>
            <LangSwitch locale={locale} />
          </Suspense>
        </nav>
      </div>
    </header>
  )
}
