'use client'

import { Link, LogOutIcon, useAuth, useConfig, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useState } from 'react'

/** Кнопка «Вийти» внизу бічної панелі адмінки + хто зараз увійшов */
export const LogoutButton: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth<{ name?: string; email?: string; role?: { name?: string } | number | string | null }>()
  const {
    config: {
      admin: {
        routes: { logout },
      },
      routes: { admin, api },
      serverURL,
    },
  } = useConfig()
  // Назву ролі задає адміністратор у розділі «Ролі». Зазвичай роль приходить разом із користувачем;
  // одразу після входу в ній лише id — тоді назву дочитуємо окремим запитом.
  const roleFromUser = user?.role && typeof user.role === 'object' ? user.role.name || '' : ''
  const roleID = user?.role && typeof user.role !== 'object' ? user.role : null
  const [fetched, setFetched] = useState<{ id: number | string; name: string } | null>(null)
  useEffect(() => {
    if (roleID === null) return
    let cancelled = false
    fetch(`${serverURL || ''}${api}/roles/${roleID}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((role: { name?: string } | null) => {
        if (!cancelled && role?.name) setFetched({ id: roleID, name: role.name })
      })
      .catch(() => null)
    return () => {
      cancelled = true
    }
  }, [roleID, api, serverURL])
  const roleName = roleFromUser || (fetched && fetched.id === roleID ? fetched.name : '')
  const label = t('authentication:logOut')

  return (
    <div className="cartel-logout">
      {user && (
        <div className="cartel-logout__user">
          <span className="cartel-logout__name">{user.name || user.email}</span>
          <span className="cartel-logout__meta">
            {roleName}
            {roleName && user.email ? ' · ' : ''}
            {user.email}
          </span>
        </div>
      )}
      <Link
        className="cartel-logout__btn"
        href={formatAdminURL({ adminRoute: admin, path: logout })}
        prefetch={false}
        aria-label={label}
        title={label}
      >
        <LogOutIcon />
        <span>{label}</span>
      </Link>
    </div>
  )
}
