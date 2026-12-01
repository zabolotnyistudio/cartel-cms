import type { ServerProps } from 'payload'
import React from 'react'

import { canEdit, canRead, isAdminUser } from '../../access'

type Link = { href: string; label: string; primary?: boolean }

/** Панель «Швидкі дії» над дашбордом: показує лише те, до чого користувач має доступ. */
export const Welcome = async ({ payload, user, i18n }: ServerProps) => {
  const name = (user as { name?: string } | undefined)?.name
  const uk = i18n?.language !== 'en'
  const tr = (u: string, e: string) => (uk ? u : e)
  const admin = '/admin/collections'

  const links: Link[] = []

  if (canEdit(user, 'pages')) {
    const res = await payload.find({ collection: 'pages', where: { slug: { equals: 'home' } }, limit: 1, depth: 0, draft: true, overrideAccess: true })
    const homeID = res.docs[0]?.id
    if (homeID) links.push({ href: `${admin}/pages/${homeID}`, label: tr('Редагувати головну сторінку', 'Edit home page'), primary: true })
  }
  if (canRead(user, 'inquiries')) {
    const { totalDocs } = await payload.count({ collection: 'inquiries', where: { status: { equals: 'new' } }, overrideAccess: true })
    links.push({
      href: `${admin}/inquiries?where[status][equals]=new`,
      label: tr(`Нові звернення: ${totalDocs}`, `New inquiries: ${totalDocs}`),
      primary: totalDocs > 0,
    })
  }
  if (canEdit(user, 'brands')) links.push({ href: `${admin}/brands/create`, label: tr('Додати бренд', 'Add a brand') })
  if (canEdit(user, 'investments')) links.push({ href: `${admin}/investments/create`, label: tr('Додати інвестпроєкт', 'Add an investment project') })
  if (canEdit(user, 'settings')) links.push({ href: '/admin/globals/site-settings', label: tr('Змінити контакти компанії', 'Change company contacts') })
  if (canRead(user, 'media')) links.push({ href: `${admin}/media`, label: tr('Медіатека', 'Media library') })
  if (canRead(user, 'applications')) {
    const { totalDocs } = await payload.count({ collection: 'applications', where: { status: { equals: 'new' } }, overrideAccess: true })
    links.push({
      href: `${admin}/applications?where[status][equals]=new`,
      label: tr(`Нові заявки: ${totalDocs}`, `New applications: ${totalDocs}`),
      primary: totalDocs > 0,
    })
  }
  if (canEdit(user, 'vacancies')) links.push({ href: `${admin}/vacancies/create`, label: tr('Додати вакансію', 'Add a vacancy') })
  if (canRead(user, 'vacancies')) links.push({ href: `${admin}/vacancies`, label: tr('Усі вакансії', 'All vacancies') })
  if (isAdminUser(user)) links.push({ href: `${admin}/roles`, label: tr('Ролі та доступи', 'Roles and access') })

  const content = canRead(user, 'pages') || canRead(user, 'brands') || canRead(user, 'investments') || canRead(user, 'settings')
  const hr = canRead(user, 'vacancies') || canRead(user, 'applications')
  const intro = content
    ? tr(
        'Змінюйте сторінки, бренди й контакти. Після змін натисніть «Опублікувати» — сайт оновиться одразу. Кнопка з оком відкриває попередній перегляд.',
        'Edit pages, brands and contacts. Press “Publish” after changes — the site updates immediately. The eye button opens a preview.',
      )
    : hr
      ? tr(
          'Тут ви керуєте вакансіями та переглядаєте заявки кандидатів. Вакансія видна на сайті, поки її статус «Активна».',
          'Manage vacancies and review applications here. A vacancy is visible on the site while its status is “Active”.',
        )
      : links.length
        ? tr('У меню ліворуч — розділи, до яких у вас є доступ.', 'The menu on the left shows the sections you have access to.')
        : tr(
            'Для вашої ролі поки не відкрито жодного розділу. Зверніться до адміністратора.',
            'No sections are open for your role yet. Please contact the administrator.',
          )

  return (
    <div style={{ marginBottom: 'calc(var(--base) * 2)' }}>
      <h2 style={{ margin: '0 0 6px' }}>
        {tr('Вітаємо', 'Welcome')}
        {name ? `, ${name}` : ''}!
      </h2>
      <p style={{ margin: '0 0 16px', opacity: 0.75 }}>{intro}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={`btn btn--size-medium ${l.primary ? 'btn--style-primary' : 'btn--style-secondary'}`}
            style={{ margin: 0 }}
          >
            {l.label}
          </a>
        ))}
        {content && (
          <a href="/uk" target="_blank" rel="noopener noreferrer" className="btn btn--size-medium btn--style-secondary" style={{ margin: 0 }}>
            {tr('Відкрити сайт ↗', 'Open website ↗')}
          </a>
        )}
      </div>
    </div>
  )
}
