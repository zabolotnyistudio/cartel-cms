import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { type JSXConvertersFunction, RichText } from '@payloadcms/richtext-lexical/react'
import { hasText } from '@payloadcms/richtext-lexical/shared'
import React from 'react'

import { isExternal, localizeHref } from '../../lib/utils'

type LinkFields = {
  linkType?: 'custom' | 'internal'
  url?: string | null
  newTab?: boolean | null
  doc?: { relationTo?: string; value?: unknown } | null
}

/** Внутрішнє посилання з редактора (на сторінку чи бренд) → адреса на сайті потрібною мовою */
const internalHref = (doc: LinkFields['doc'], locale: string) => {
  const value = doc?.value
  const slug = value && typeof value === 'object' ? (value as { slug?: string }).slug : undefined
  if (!slug) return `/${locale}`
  if (doc?.relationTo === 'brands') return `/${locale}/brands/${slug}`
  return slug === 'home' ? `/${locale}` : `/${locale}/${slug}`
}

/**
 * Форматований текст з адмінки. Посилання ведуть на правильну мовну версію сайту
 * (внутрішні — на сторінку чи бренд, «/brands» → «/uk/brands»), зовнішні відкриваються в новій вкладці.
 * Порожній текст (редактор очистили) не виводиться зовсім.
 */
export const SiteRichText: React.FC<{ data: unknown; locale: string; className?: string }> = ({ data, locale, className = 'rich' }) => {
  if (!data || !hasText(data as SerializedEditorState)) return null

  const link = ({ node, nodesToJSX }: { node: { fields: LinkFields; children: unknown[] }; nodesToJSX: (a: { nodes: unknown[] }) => React.ReactNode[] }) => {
    const f = node.fields || {}
    const href = f.linkType === 'internal' ? internalHref(f.doc, locale) : localizeHref(f.url, locale)
    const newTab = Boolean(f.newTab) || isExternal(href)
    return (
      <a href={href} {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {nodesToJSX({ nodes: node.children })}
      </a>
    )
  }

  const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    link: link as never,
    autolink: link as never,
    // Невідомі сайту вузли не показуємо (замість службового «unknown node»)
    relationship: () => null,
    unknown: () => null,
  })

  return <RichText data={data as SerializedEditorState} className={className} converters={converters} />
}
