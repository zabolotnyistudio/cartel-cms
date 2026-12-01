import type { MetadataRoute } from 'next'

import { isNoIndex, publicSiteURL } from '../utilities/publicURL'

// Адреса сайту і NOINDEX читаються під час роботи сервера, а не «запікаються» у збірку
export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  const base = publicSiteURL()
  // На тестовому домені індексацію можна вимкнути: NEXT_PUBLIC_NOINDEX=true
  if (isNoIndex()) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    // Фото з медіатеки (/api/media/file/…) відкриті для Google і соцмереж — інакше не буде прев’ю; решта API закрита
    rules: { userAgent: '*', allow: ['/', '/api/media/file/'], disallow: ['/admin', '/api/'] },
    sitemap: `${base}/sitemap.xml`,
  }
}
