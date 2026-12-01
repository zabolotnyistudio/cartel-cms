import Link from 'next/link'
import React from 'react'

import type { SiteSetting } from '../../payload-types'
import { t, visibleNavItems } from '../../lib/i18n'
import { socialName, telHref } from '../../lib/utils'

export const Footer: React.FC<{ locale: string; settings: SiteSetting | null; published?: Set<string> | null }> = ({ locale, settings, published }) => {
  const d = t(locale)
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <Link href={`/${locale}`} className="logo">
            CARTEL
          </Link>
          {settings?.footerText && <p className="muted pre-line">{settings.footerText}</p>}
        </div>
        <nav className="footer__nav">
          {visibleNavItems(published).map((item) => (
            <Link key={item.key} href={`/${locale}${item.href}`}>
              {d.nav[item.key]}
            </Link>
          ))}
        </nav>
        <div className="footer__contacts">
          {settings?.phone && <a href={telHref(settings.phone)}>{settings.phone}</a>}
          {settings?.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
          {settings?.officeAddress && <span className="muted">{settings.officeAddress}</span>}
          {!!settings?.socials?.length && (
            <div className="socials">
              {settings.socials.map((s) => (
                <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer">
                  {socialName(s.network, s.url)}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="container footer__legal">
        <span>{settings?.legal || `© ${new Date().getFullYear()} CARTEL. ${d.footer.rights}.`}</span>
        {/* Адмінка — окремий застосунок, тому звичайне посилання, а не <Link> */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/admin" rel="nofollow">
          {d.footer.admin}
        </a>
      </div>
    </footer>
  )
}
