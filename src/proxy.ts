import { NextResponse, type NextRequest } from 'next/server'

import { localizeHref } from './lib/utils'
import { normalizePath } from './utilities/normalizePath'
import { hasPublicSiteURL, publicSiteURL } from './utilities/publicURL'

type RedirectRule = { to: string; permanent: boolean }

// Переадресації кешуються в пам'яті на 60 секунд, щоб не звертатися до бази на кожен запит
const TTL_MS = 60 * 1000
let cache: { at: number; rules: Map<string, RedirectRule> } | null = null
let loading: Promise<Map<string, RedirectRule>> | null = null

const internalOrigin = (request: NextRequest) =>
  process.env.INTERNAL_URL || (process.env.VERCEL ? request.nextUrl.origin : `http://127.0.0.1:${process.env.PORT || 3000}`)

const loadRedirects = async (request: NextRequest): Promise<Map<string, RedirectRule>> => {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rules
  if (!loading) {
    loading = (async () => {
      try {
        const res = await fetch(`${internalOrigin(request)}/api/redirects?limit=0&pagination=false&depth=0`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(3000),
        })
        if (!res.ok) throw new Error(String(res.status))
        const json = (await res.json()) as { docs?: { from?: string; to?: string; permanent?: boolean }[] }
        const rules = new Map<string, RedirectRule>()
        for (const doc of json.docs || []) {
          if (doc.from && doc.to) rules.set(normalizePath(doc.from), { to: doc.to, permanent: doc.permanent !== false })
        }
        cache = { at: Date.now(), rules }
      } catch {
        // База недоступна — працюємо з останнім відомим списком і спробуємо знову через 10 секунд
        cache = { at: Date.now() - TTL_MS + 10_000, rules: cache?.rules ?? new Map() }
      } finally {
        loading = null
      }
      return cache!.rules
    })()
  }
  return loading
}

/** Українська мова адмінки за замовчуванням, навіть якщо браузер англомовний */
const adminLanguage = (request: NextRequest) => {
  if (request.cookies.has('payload-lng')) return NextResponse.next()
  const headers = new Headers(request.headers)
  const cookie = headers.get('cookie')
  headers.set('cookie', cookie ? `${cookie}; payload-lng=uk` : 'payload-lng=uk')
  const response = NextResponse.next({ request: { headers } })
  response.cookies.set('payload-lng', 'uk', { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  return response
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminLanguage(request)

  const rules = await loadRedirects(request)
  if (rules.size) {
    const rule = rules.get(normalizePath(pathname))
    if (rule) {
      // За nginx Next бачить http, тому базою беремо публічну адресу сайту
      const base = hasPublicSiteURL() ? publicSiteURL() : request.nextUrl.origin
      // «/about» → «/uk/about»; параметри відвідувача (utm_*, gclid) зберігаються
      const url = new URL(localizeHref(rule.to, 'uk'), base)
      request.nextUrl.searchParams.forEach((v, k) => {
        if (!url.searchParams.has(k)) url.searchParams.append(k, v)
      })
      return NextResponse.redirect(url.toString(), rule.permanent ? 301 : 302)
    }
  }
  return NextResponse.next()
}

export const config = {
  // Усе, крім API, службових файлів Next.js і мапи сайту
  matcher: ['/((?!api(?:/|$)|_next/|sitemap\\.xml$|robots\\.txt$|icon(?:\\.[a-z]+)?$|favicon\\.ico$).*)'],
}
