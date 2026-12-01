// Перевірка відповідності «адмінка → сайт»: кожна дія редактора через REST API (те саме, що робить адмінка)
// одразу перевіряється на HTML публічного сайту. Тестові записи створюються з унікальною міткою і в кінці видаляються,
// змінені демо-дані повертаються до початкового стану.
//   BASE=https://test.cartel.ua ADMIN_PW=… MARKETING_PW=… HR_PW=… node scripts/check-parity.mjs
// Запускайте на тестовій базі з демо-даними (npm run seed). Триває 1–2 хвилини (чекає оновлення переадресацій).
const BASE = (process.env.BASE || 'http://localhost:3000').replace(/\/$/, '')
const PW = {
  admin: process.env.ADMIN_PW || process.env.SEED_ADMIN_PASSWORD,
  marketing: process.env.MARKETING_PW || process.env.SEED_MARKETING_PASSWORD,
  hr: process.env.HR_PW || process.env.SEED_HR_PASSWORD,
}
if (!PW.admin || !PW.marketing || !PW.hr) {
  console.error('Задайте паролі демо-користувачів: ADMIN_PW, MARKETING_PW, HR_PW (або SEED_*_PASSWORD).')
  process.exit(2)
}

let pass = 0
let fail = 0
const failures = []
const check = (name, cond, extra = '') => {
  if (cond) pass++
  else {
    fail++
    failures.push(name)
  }
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra ? ' — ' + extra : ''}`)
}
const section = (t) => console.log(`\n=== ${t} ===`)
const S = Date.now().toString(36)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const login = async (role) => {
  const r = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `${role}@cartel.demo`, password: PW[role] }),
  })
  const token = (await r.json()).token
  if (!token) throw new Error(`Не вдалося увійти як ${role}`)
  return token
}
const api = async (method, path, token, body) => {
  const headers = {}
  if (token) headers.Authorization = `JWT ${token}`
  let payload
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['content-type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const r = await fetch(`${BASE}${path}`, { method, headers, body: payload })
  let json = null
  try {
    json = await r.json()
  } catch {}
  return { status: r.status, json, doc: json?.doc ?? json?.result ?? null }
}
/** Сторінка сайту: статус, HTML і заголовок Location (без переходу за переадресацією) */
const get = async (path, token) => {
  const r = await fetch(`${BASE}${path}`, { redirect: 'manual', headers: token ? { cookie: `payload-token=${token}` } : {} })
  return { status: r.status, html: await r.text(), location: r.headers.get('location') || '' }
}
const html = async (path, token) => (await get(path, token)).html
const jsonLd = (h) =>
  [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
    try {
      return [].concat(JSON.parse(m[1]))
    } catch {
      return [{ '@type': 'INVALID' }]
    }
  })
const count = (h, needle) => h.split(needle).length - 1
const before = (h, a, b) => h.indexOf(a) >= 0 && h.indexOf(b) >= 0 && h.indexOf(a) < h.indexOf(b)

// rich text (Lexical)
const node = (type, extra = {}) => ({ type, version: 1, format: '', indent: 0, direction: 'ltr', ...extra })
const txt = (text) => ({ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 })
const para = (...children) => node('paragraph', { textFormat: 0, textStyle: '', children })
const rich = (...children) => ({ root: node('root', { children }) })
const link = (text, fields) => node('link', { version: 3, fields: { newTab: false, ...fields }, children: [txt(text)] })
const emptyRich = () => rich(para())

const cleanup = [] // [collection, id, token]
const created = async (collection, token, body, query = 'locale=uk') => {
  const r = await api('POST', `/api/${collection}?${query}`, token, body)
  if (r.doc?.id) cleanup.push([collection, r.doc.id, token])
  return r
}

const t = { admin: await login('admin'), marketing: await login('marketing'), hr: await login('hr') }
const media = (await api('GET', '/api/media?limit=6&depth=0&sort=id&where[mimeType][contains]=image', t.marketing)).json.docs
const [IMG, IMG2, IMG3, IMG4, IMG5] = media
const about = (await api('GET', '/api/pages?where[slug][equals]=about&depth=0&locale=uk', t.marketing)).json.docs[0]

try {
  // Переадресації створюємо на початку: вони починають діяти протягом хвилини, перевіряємо в кінці
  const redirNL = await created('redirects', t.admin, { from: `/old-${S}`, to: '/contacts', permanent: true }, '')
  const redirIcon = await created('redirects', t.admin, { from: `/iconic-${S}.html`, to: '/uk/about', permanent: false }, '')
  const redirectsAt = Date.now()

  // ------------------------------------------------------------------ Сторінки
  section('Сторінки: назва, адреса, SEO, чернетки')
  let r = await created('pages', t.marketing, { title: `Parity T1 ${S}`, slug: `parity-t1-${S}`, layout: [], _status: 'published' })
  let slug = r.doc?.slug
  let h = await html(`/uk/${slug}`)
  check('сторінка без блоків: назва → <h1> і <title>', h.includes(`<h1>Parity T1 ${S}</h1>`) && h.includes(`<title>Parity T1 ${S} — CARTEL</title>`), slug)
  check('canonical і hreflang вказують на адресу сторінки', h.includes(`/uk/${slug}"`) && h.includes(`/en/${slug}"`) && h.includes('rel="canonical"'))
  check('EN без перекладу показує українську назву (fallback)', (await html(`/en/${slug}`)).includes(`<h1>Parity T1 ${S}</h1>`))
  await api('PATCH', `/api/pages/${r.doc.id}?locale=en`, t.marketing, { title: `EN T1 ${S}`, _status: 'published' })
  h = await html(`/en/${slug}`)
  check('англійська назва показується на /en, українська лишається на /uk', h.includes(`<h1>EN T1 ${S}</h1>`) && (await html(`/uk/${slug}`)).includes(`<h1>Parity T1 ${S}</h1>`))

  // slug і sitemap
  let sm = await html('/sitemap.xml')
  check('опублікована сторінка є в sitemap.xml (обидві мови)', sm.includes(`/uk/${slug}</loc>`) && sm.includes(`/en/${slug}</loc>`))
  r = await api('PATCH', `/api/pages/${r.doc.id}?locale=uk`, t.marketing, { slug: `parity-t1b-${S}`, generateSlug: false, _status: 'published' })
  check('зміна адреси: нова відкривається, стара — 404', r.doc?.slug === `parity-t1b-${S}` && (await get(`/uk/parity-t1b-${S}`)).status === 200 && (await get(`/uk/${slug}`)).status === 404, r.doc?.slug)
  await api('PATCH', `/api/pages/${r.doc.id}?locale=uk`, t.marketing, { _status: 'draft' })
  sm = await html('/sitemap.xml')
  check('зняття з публікації: 404 для гостя і немає в sitemap', (await get(`/uk/parity-t1b-${S}`)).status === 404 && !sm.includes(`parity-t1b-${S}`))

  // SEO
  r = await created('pages', t.marketing, {
    title: `UA T4 ${S}`,
    slug: `parity-t4-${S}`,
    layout: [],
    seo: { title: `UASEO T4 ${S}`, description: `UADESC T4 ${S}`, image: IMG.id },
    _status: 'published',
  })
  slug = r.doc?.slug
  h = await html(`/uk/${slug}`)
  check('SEO-заголовок → <title> без суфікса і og:title', h.includes(`<title>UASEO T4 ${S}</title>`) && h.includes(`property="og:title" content="UASEO T4 ${S}"`))
  check('SEO-опис → meta description і og:description', h.includes(`name="description" content="UADESC T4 ${S}"`) && h.includes(`property="og:description" content="UADESC T4 ${S}"`))
  check('картинка для соцмереж → og:image', new RegExp(`property="og:image" content="[^"]*${IMG.filename.replace(/\.[a-z]+$/, '')}`).test(h), IMG.filename)
  await api('PATCH', `/api/pages/${r.doc.id}?locale=en`, t.marketing, { title: `EN T4 ${S}`, _status: 'published' })
  h = await html(`/en/${slug}`)
  check('порожній англійський SEO → англійська назва сторінки, а не український SEO-текст', h.includes(`<title>EN T4 ${S} — CARTEL</title>`) && !h.includes('UASEO T4') && !h.includes('UADESC T4'))
  await api('PATCH', `/api/pages/${r.doc.id}?locale=en`, t.marketing, { seo: { title: `ENSEO T4 ${S}` }, _status: 'published' })
  check('англійський SEO-заголовок показується лише на /en', (await html(`/en/${slug}`)).includes(`<title>ENSEO T4 ${S}</title>`) && (await html(`/uk/${slug}`)).includes(`<title>UASEO T4 ${S}</title>`))

  // чернетки
  r = await created('pages', t.marketing, { title: `Draft T8 ${S}`, slug: `parity-t8-${S}`, layout: [], _status: 'draft' }, 'locale=uk&draft=true')
  slug = r.doc?.slug
  check('чернетка: гість бачить 404', (await get(`/uk/${slug}`)).status === 404)
  const pv = await get(`/uk/${slug}?preview=1`, t.marketing)
  check('чернетка: маркетолог бачить її в режимі перегляду', pv.status === 200 && pv.html.includes(`<h1>Draft T8 ${S}</h1>`) && pv.html.includes('preview-bar'))
  check('чернетка: HR у режимі перегляду її не бачить', (await get(`/uk/${slug}?preview=1`, t.hr)).status === 404)
  await api('PATCH', `/api/pages/${r.doc.id}?locale=uk`, t.marketing, { _status: 'published' })
  await api('PATCH', `/api/pages/${r.doc.id}?locale=uk&draft=true`, t.marketing, { title: `Edited T8 ${S}`, _status: 'draft' })
  check('збережена чернетка не змінює опубліковану сторінку', (await html(`/uk/${slug}`)).includes(`<h1>Draft T8 ${S}</h1>`))
  check('…але видна в режимі перегляду', (await html(`/uk/${slug}?preview=1`, t.marketing)).includes(`<h1>Edited T8 ${S}</h1>`))
  await api('PATCH', `/api/pages/${r.doc.id}?locale=uk`, t.marketing, { title: `Edited T8 ${S}`, _status: 'published' })
  check('«Опублікувати зміни» — зміни на сайті', (await html(`/uk/${slug}`)).includes(`<h1>Edited T8 ${S}</h1>`))

  // службові адреси, права, створення англійською
  r = await api('PATCH', `/api/pages/${about.id}?locale=uk`, t.marketing, { slug: `hacked-${S}`, _status: 'published' })
  check('адресу сторінки з меню («Про компанію») змінити не можна — меню не зламається', (await get('/uk/about')).status === 200 && (await get(`/uk/hacked-${S}`)).status === 404)
  check('HR не може змінювати сторінки (403)', (await api('PATCH', `/api/pages/${about.id}?locale=uk`, t.hr, { title: `hack ${S}` })).status === 403)
  check('гість не може створювати сторінки', [401, 403].includes((await api('POST', '/api/pages?locale=uk', null, { title: 'x', slug: `x-${S}` })).status))
  r = await created('pages', t.marketing, { title: `OnlyEN ${S}`, slug: `parity-en-${S}`, layout: [], _status: 'published' }, 'locale=en')
  check('сторінку створено англійською → на /uk назва не порожня', (await html(`/uk/${r.doc?.slug}`)).includes(`<h1>OnlyEN ${S}</h1>`), r.doc?.slug)

  // ------------------------------------------------------------------ Блоки
  section('Блоки: кожне поле на сайті')
  r = await created('pages', t.marketing, {
    title: `Blocks ${S}`,
    slug: `parity-blocks-${S}`,
    _status: 'published',
    layout: [
      { blockType: 'hero', media: IMG.id, heading: `HeroH ${S}`, subheading: `Sub1 ${S}\nSub2 ${S}`, buttonText: `HeroBtn ${S}`, buttonLink: '/brands', fullHeight: true },
      {
        blockType: 'textImage',
        heading: `TI-L ${S}`,
        image: IMG2.id,
        imagePosition: 'left',
        buttonText: `Ext ${S}`,
        buttonLink: 'https://example.com/x',
        text: rich(
          para(txt(`Rich ${S} `), link(`Internal ${S}`, { linkType: 'internal', doc: { relationTo: 'pages', value: about.id } })),
          para(link(`Custom ${S}`, { linkType: 'custom', url: '/brands' }), link(`Outer ${S}`, { linkType: 'custom', url: 'https://example.org/y' })),
        ),
      },
      { blockType: 'textImage', heading: `TI-N ${S}` },
      { blockType: 'largeImage', media: IMG3.id, caption: `Cap ${S}`, fullWidth: false },
      { blockType: 'gallery', heading: `Gal ${S}`, images: [IMG5.id, IMG4.id, IMG3.id] },
      { blockType: 'gallery', heading: `GalEmpty ${S}`, images: [] },
      {
        blockType: 'cards',
        heading: `Cards ${S}`,
        intro: `CI1 ${S}\nCI2 ${S}`,
        columns: '4',
        items: [
          { title: `C1 ${S}`, text: `CT ${S}`, image: IMG.id, linkText: `Go ${S}`, link: '/about' },
          { title: `C2 ${S}`, link: 'https://example.com/card' },
        ],
      },
      { blockType: 'cards', items: [] },
      { blockType: 'stats', heading: `Stats ${S}`, items: [{ value: '77+', label: `SL ${S}` }, { value: '2011', label: `Year ${S}` }] },
      { blockType: 'quotes', heading: `Q ${S}`, items: [{ quote: `Quote ${S}`, author: `Author ${S}`, role: `Role ${S}`, photo: IMG2.id }, { quote: '', author: `Ghost ${S}` }] },
      { blockType: 'video', heading: `Vid ${S}`, source: 'url', url: 'https://www.youtube.com/watch?si=abc&v=dQw4w9WgXcQ&t=90', caption: `VCap ${S}` },
      { blockType: 'video', heading: `Vid2 ${S}`, source: 'url', url: 'https://vimeo.com/channels/staffpicks/123456789' },
      { blockType: 'team', heading: `Team ${S}`, intro: `TIntro ${S}`, members: [{ photo: IMG3.id, name: `Member ${S}`, position: `Pos ${S}`, bio: `Bio ${S}` }] },
      {
        blockType: 'signatureEvents',
        heading: `Ev ${S}`,
        intro: `EvIntro ${S}`,
        events: [
          { title: `Event ${S}`, date: `Date ${S}`, description: `EvDesc ${S}`, images: [IMG.id, IMG2.id, IMG3.id, IMG4.id, IMG5.id], videoUrl: 'https://youtu.be/dQw4w9WgXcQ' },
          { title: `EventNoImg ${S}` },
        ],
      },
      { blockType: 'cta', heading: `CTA ${S}`, text: `CtaText ${S}`, buttonText: `CtaBtn ${S}`, buttonLink: '/contacts', background: IMG4.id },
      { blockType: 'contacts', heading: `Cont ${S}`, showCompany: true, showBrands: true, showRecruiter: true },
      { blockType: 'contactForm', heading: `Form1 ${S}`, intro: `FI ${S}`, defaultDirection: 'creators', showDirection: true },
      { blockType: 'contactForm', heading: `Form2 ${S}`, defaultDirection: 'general', showDirection: false },
      { blockType: 'hero', heading: `Hero2 ${S}`, hidden: true },
    ],
  })
  check('сторінка з усіма 15 блоками збережена', r.status === 201, JSON.stringify(r.json?.errors || r.json)?.slice(0, 300))
  const blocksPage = r.doc
  slug = blocksPage?.slug
  h = await html(`/uk/${slug}`)
  const en = await html(`/en/${slug}`)
  check('Hero: заголовок як <h1>, на весь екран, фото з alt', h.includes(`<h1>HeroH ${S}</h1>`) && h.includes('hero--full') && h.includes('class="hero__media"') && h.includes('hero__scroll'))
  check('Hero: підзаголовок зберігає перенос рядка', new RegExp(`class="hero__sub pre-line">Sub1 ${S}\\nSub2 ${S}<`).test(h))
  check('Hero: кнопка веде на мовну версію (/uk/brands і /en/brands)', h.includes(`href="/uk/brands">HeroBtn ${S}</a>`) && en.includes(`href="/en/brands">HeroBtn ${S}</a>`))
  check('Hero на першому місці — без окремого блоку з назвою сторінки', !h.includes('page-title'))
  check('Текст із фото: фото ліворуч', h.includes('text-image text-image--left'))
  check('Текст із фото: зовнішня кнопка відкривається в новій вкладці', h.includes(`href="https://example.com/x" target="_blank" rel="noopener noreferrer">Ext ${S}</a>`))
  check('Текст: внутрішнє посилання веде на сторінку потрібною мовою', h.includes(`href="/uk/about">Internal ${S}</a>`) && en.includes(`href="/en/about">Internal ${S}</a>`), (h.match(new RegExp(`<a[^>]*>Internal ${S}`)) || [''])[0])
  check('Текст: посилання «/brands» отримує мову, зовнішнє — нову вкладку', en.includes(`href="/en/brands">Custom ${S}</a>`) && h.includes(`href="https://example.org/y" target="_blank" rel="noopener noreferrer">Outer ${S}</a>`))
  check('Текст без фото: окремий варіант верстки', h.includes('text-image--noimg') && h.includes(`TI-N ${S}`))
  check('Велике фото: підпис і ширина «в контейнері»', h.includes(`Cap ${S}</figcaption>`))
  // шукаємо за назвою зменшеної копії: у хмарному сховищі назви файлів мають випадковий суфікс
  const thumb = (m) => m.sizes?.card?.filename || m.filename
  const galleryHTML = h.slice(h.indexOf(`Gal ${S}`))
  const galleryOrder = [IMG5, IMG4, IMG3].map((m) => galleryHTML.indexOf(thumb(m)))
  check('Галерея: порядок фото як в адмінці', galleryOrder.every((i) => i > 0) && galleryOrder[0] < galleryOrder[1] && galleryOrder[1] < galleryOrder[2], galleryOrder.join(','))
  check('Порожня галерея не показується', !h.includes(`GalEmpty ${S}`))
  check('Картки: 4 в ряд, вступ із переносом, фото, текст', h.includes('grid grid--4') && new RegExp(`CI1 ${S}\\nCI2 ${S}`).test(h) && h.includes(`<h3>C1 ${S}</h3>`) && h.includes(`CT ${S}`))
  check('Картка: посилання з текстом і мовою', new RegExp(`href="/uk/about">Go ${S}(<!-- -->)? →</a>`).test(h))
  check('Картка: посилання без тексту не губиться, зовнішнє — в новій вкладці', /href="https:\/\/example\.com\/card" target="_blank" rel="noopener noreferrer">Детальніше(<!-- -->)? →<\/a>/.test(h))
  check('Порожній блок карток не лишає порожньої сітки', !/<div class="grid grid--\d"><\/div>/.test(h))
  check('Цифри: значення і підпис', h.includes('77+') && h.includes(`SL ${S}`) && h.includes('2011'))
  check('Цитата: текст, автор, посада, фото', h.includes(`Quote ${S}`) && h.includes(`<b>Author ${S}</b>`) && h.includes(`Role ${S}`) && h.includes('quote__photo'))
  check('Цитата без тексту не показується', !h.includes(`Ghost ${S}`))
  check('Відео YouTube: будь-який формат посилання + час початку', h.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ?start=90') && h.includes(`VCap ${S}`))
  check('Відео Vimeo з каналу', h.includes('player.vimeo.com/video/123456789'))
  check('Команда: фото, ім’я, посада, біо', h.includes(`<h3>Member ${S}</h3>`) && h.includes(`Pos ${S}`) && h.includes(`Bio ${S}`) && h.includes(`TIntro ${S}`))
  const evPart = h.slice(h.indexOf(`Ev ${S}`), h.indexOf(`CTA ${S}`))
  check('Знакова подія: усі 5 фото (а не лише 3), дата, підпис, відео', count(evPart, 'class="event__photo"') === 5 && evPart.includes(`Date ${S}`) && evPart.includes(`EvDesc ${S}`) && evPart.includes('embed/dQw4w9WgXcQ'), String(count(evPart, 'class="event__photo"')))
  check('Подія без фото — без порожньої колонки', evPart.includes('event--noimg') && evPart.includes(`EventNoImg ${S}`))
  check('CTA: текст, кнопка, фонове фото', h.includes(`CtaText ${S}`) && h.includes(`href="/uk/contacts">CtaBtn ${S}</a>`) && h.includes('cta--image'))
  check('Контакти: компанія, рекрутер і таблиця закладів', h.includes('contacts-company') && h.includes('data-testid="venues-table"') && h.includes('t.me/'))
  check('Форма звернення: заголовок, вступ, напрям за замовчуванням', h.includes(`Form1 ${S}`) && h.includes(`FI ${S}`) && /<option value="creators" selected/.test(h))
  check('Дві форми на сторінці мають різні id (#form веде на першу)', count(h, 'id="form"') === 1 && count(h, 'data-testid="inquiry-form"') === 2)
  check('Прихований блок не показується ні на /uk, ні на /en', !h.includes(`Hero2 ${S}`) && !en.includes(`Hero2 ${S}`))
  check('без SEO-опису description береться з тексту сторінки', new RegExp(`name="description" content="Sub1 ${S} Sub2 ${S}"`).test(h))

  // приховати / показати / переставити
  const full = (await api('GET', `/api/pages/${blocksPage.id}?depth=0&locale=uk`, t.marketing)).json
  const layout = full.layout
  const toggled = layout.map((b) => (b.blockType === 'cta' ? { ...b, hidden: true } : b))
  await api('PATCH', `/api/pages/${blocksPage.id}?locale=uk`, t.marketing, { layout: toggled, _status: 'published' })
  check('«Приховати блок на сайті» ховає блок на обох мовах', !(await html(`/uk/${slug}`)).includes(`CTA ${S}`) && !(await html(`/en/${slug}`)).includes(`CTA ${S}`))
  const reordered = [layout[0], ...layout.slice(1).reverse()]
  await api('PATCH', `/api/pages/${blocksPage.id}?locale=uk`, t.marketing, { layout: reordered, _status: 'published' })
  h = await html(`/uk/${slug}`)
  check('перестановка блоків змінює порядок на сайті', before(h, `Team ${S}`, `Cards ${S}`) && before(h, `CTA ${S}`, `Gal ${S}`))
  const hideHero = reordered.map((b, i) => (i === 0 ? { ...b, hidden: true } : b))
  await api('PATCH', `/api/pages/${blocksPage.id}?locale=uk`, t.marketing, { layout: hideHero, _status: 'published' })
  h = await html(`/uk/${slug}`)
  check('приховали перший Hero → назва сторінки стає <h1>', h.includes(`<h1>Blocks ${S}</h1>`) && !h.includes(`HeroH ${S}`))
  check('фото прихованого блоку не потрапляє в og:image', !new RegExp(`og:image" content="[^"]*${IMG.filename.replace(/\.[a-z]+$/, '')}`).test(h))
  const noHeading = reordered.map((b, i) => (i === 0 ? { ...b, heading: '' } : b))
  await api('PATCH', `/api/pages/${blocksPage.id}?locale=uk`, t.marketing, { layout: noHeading, _status: 'published' })
  h = await html(`/uk/${slug}`)
  check('Hero без заголовка: на сторінці все одно рівно один <h1>', count(h, '<h1') === 1 && h.includes(`<h1 class="sr-only">Blocks ${S}</h1>`), String(count(h, '<h1')))

  // валідація в адмінці
  r = await api('POST', '/api/pages?locale=uk', t.marketing, { title: `Bad ${S}`, slug: `bad-${S}`, layout: [{ blockType: 'hero', heading: 'x', buttonText: 'Текст без посилання' }], _status: 'published' })
  if (r.doc?.id) cleanup.push(['pages', r.doc.id, t.marketing])
  check('кнопка з текстом, але без посилання не зберігається (400)', r.status === 400, String(r.status))
  r = await api('POST', '/api/pages?locale=uk', t.marketing, { title: `Bad2 ${S}`, slug: `bad2-${S}`, layout: [{ blockType: 'hero', heading: 'x', buttonText: 'Go', buttonLink: 'javascript:alert(1)' }], _status: 'published' })
  if (r.doc?.id) cleanup.push(['pages', r.doc.id, t.marketing])
  check('небезпечне посилання кнопки (javascript:) не зберігається', r.status === 400, String(r.status))
  r = await api('POST', '/api/pages?locale=uk', t.marketing, { title: `Bad3 ${S}`, slug: `bad3-${S}`, layout: [{ blockType: 'video', source: 'file', file: IMG.id }], _status: 'published' })
  if (r.doc?.id) cleanup.push(['pages', r.doc.id, t.marketing])
  check('фото замість відеофайлу в блоці «Відео» не зберігається', r.status === 400, String(r.status))

  // ------------------------------------------------------------------ Бренди
  section('Бренди: усі поля картки на сайті')
  r = await created('brands', t.marketing, {
    name: `Parity Rest ${S}`,
    category: 'restaurants',
    order: 1,
    _status: 'published',
    heroMedia: IMG2.id,
    cardDescription: `CardDesc ${S}`,
    description: rich(para(txt(`BrandText ${S} `), link(`BrandLink ${S}`, { linkType: 'internal', doc: { relationTo: 'pages', value: about.id } }))),
    mainInfo: [{ label: `InfoL ${S}`, value: `InfoV ${S}` }, { label: '', value: '' }],
    gallery: [IMG3.id, IMG4.id],
    address: `Addr ${S}`,
    mapsUrl: 'https://maps.google.com/?q=50.45,30.52',
    lat: 50.4567,
    lng: 30.5123,
    phone: '+380 44 111 22 33',
    email: `b${S}@example.com`,
    socials: [{ network: 'instagram', url: `https://instagram.com/p${S}` }, { network: 'other', url: `https://club.example.net/${S}` }],
    websiteUrl: `https://example.com/site-${S}`,
    menuUrl: `https://example.com/menu-${S}`,
    bookingUrl: `https://example.com/book-${S}`,
    receptionPhone: '+380 44 999 99 99',
  })
  check('бренд збережено', r.status === 201, JSON.stringify(r.json?.errors || r.json)?.slice(0, 300))
  const brand = r.doc
  h = await html(`/uk/brands/${brand?.slug}`)
  check('сторінка бренду: назва, категорія, короткий опис', h.includes(`<h1>Parity Rest ${S}</h1>`) && h.includes('>Ресторани<') && h.includes(`CardDesc ${S}`))
  check('опис із посиланням на сторінку сайту', h.includes(`BrandText ${S}`) && h.includes(`href="/uk/about">BrandLink ${S}</a>`))
  check('«Основна інформація»: рядок є, порожній рядок пропущено', h.includes(`<dt>InfoL ${S}</dt><dd>InfoV ${S}</dd>`) && !h.includes('<dt></dt>'))
  check('контакти: адреса, телефон (tel:), email (mailto:), Google Maps', h.includes(`Addr ${S}`) && h.includes('href="tel:+380441112233"') && h.includes(`href="mailto:b${S}@example.com"`) && h.includes('https://maps.google.com/?q=50.45,30.52'))
  check('соцмережі: Instagram і «Інше» з назвою домену (не «Link»)', h.includes(`href="https://instagram.com/p${S}"`) && h.includes('>club.example.net<') && !h.includes('>Link<'))
  check('кнопки: сайт, меню, бронювання', h.includes(`https://example.com/site-${S}`) && h.includes(`https://example.com/menu-${S}`) && h.includes(`https://example.com/book-${S}`))
  check('телефон рецепції показується лише для готелів', !h.includes('Телефон рецепції'))
  check('карта OpenStreetMap за координатами', h.includes('openstreetmap.org/export/embed.html') && h.includes('marker=50.4567,30.5123'))
  check('галерея бренду з переглядом на весь екран', (h.match(/<a [^>]*data-lightbox/g) || []).length === 2)
  let ld = jsonLd(h).find((x) => x['@type'] === 'Restaurant')
  check('дані для Google: Restaurant з телефоном, координатами, меню', Boolean(ld && ld.telephone === '+380 44 111 22 33' && ld.geo?.latitude === 50.4567 && ld.hasMenu), JSON.stringify(ld)?.slice(0, 200))
  h = await html('/uk/brands')
  check('бренд у списку «Наші бренди», порядок 1 — першим', h.includes(`Parity Rest ${S}`) && before(h.slice(h.indexOf('class="tabs"')), `Parity Rest ${S}`, 'Готель «Гірський»'))
  check('фільтр категорій: є в «Ресторани», немає в «Готелі»', (await html('/uk/brands?category=restaurants')).includes(`Parity Rest ${S}`) && !(await html('/uk/brands?category=hotels')).includes(`Parity Rest ${S}`))
  h = await html('/uk/contacts')
  check('бренд у таблиці на «Контактах» з адресою і телефоном', h.includes(`Parity Rest ${S}`) && h.includes(`Addr ${S}`) && h.includes('+380 44 111 22 33'))
  await api('PATCH', `/api/brands/${brand.id}?locale=uk`, t.marketing, { phone: '+380 44 555 66 77', category: 'hotels', _status: 'published' })
  h = await html(`/uk/brands/${brand.slug}`)
  check('новий телефон одразу і на сторінці бренду, і на «Контактах»', h.includes('href="tel:+380445556677"') && (await html('/uk/contacts')).includes('+380 44 555 66 77'))
  check('категорію змінено на «Готелі»: є телефон рецепції, немає «Меню»', h.includes('Телефон рецепції') && h.includes('+380 44 999 99 99') && !h.includes('>Меню<'))
  check('дані для Google оновились: Hotel', jsonLd(h).some((x) => x['@type'] === 'Hotel'))
  await api('PATCH', `/api/brands/${brand.id}?locale=en`, t.marketing, { name: `EN Rest ${S}`, cardDescription: `ENCard ${S}`, _status: 'published' })
  h = await html(`/en/brands/${brand.slug}`)
  check('англійська версія бренду: назва й опис англійською, контакти спільні', h.includes(`<h1>EN Rest ${S}</h1>`) && h.includes(`ENCard ${S}`) && h.includes('href="tel:+380445556677"') && (await html(`/uk/brands/${brand.slug}`)).includes(`<h1>Parity Rest ${S}</h1>`))
  r = await api('PATCH', `/api/brands/${brand.id}?locale=uk`, t.marketing, { lng: null, _status: 'published' })
  check('лише широта без довготи не зберігається (інакше зникла б карта)', r.status === 400, String(r.status))
  await api('PATCH', `/api/brands/${brand.id}?locale=uk`, t.marketing, { _status: 'draft' })
  check('зняття бренду з публікації: 404, немає в списку і на «Контактах»', (await get(`/uk/brands/${brand.slug}`)).status === 404 && !(await html('/uk/brands')).includes(`Parity Rest ${S}`) && !(await html('/uk/contacts')).includes(`Parity Rest ${S}`))
  check('…але маркетолог бачить його в режимі перегляду', (await get(`/uk/brands/${brand.slug}?preview=1`, t.marketing)).status === 200)
  r = await created('brands', t.marketing, { name: `EnBrand ${S}`, category: 'spa', _status: 'published' }, 'locale=en')
  check('бренд створено англійською → на /uk назва не порожня', (await html(`/uk/brands/${r.doc?.slug}`)).includes(`<h1>EnBrand ${S}</h1>`), r.doc?.slug)
  check('HR не може змінювати бренди (403)', (await api('PATCH', `/api/brands/${brand.id}?locale=uk`, t.hr, { name: 'hack' })).status === 403)

  // ------------------------------------------------------------------ Інвестиції
  section('Інвестиційні проєкти')
  r = await created('investments', t.marketing, { title: `Invest ${S}`, media: IMG5.id, description: `InvD1 ${S}\nInvD2 ${S}`, buttonUrl: `https://example.com/inv-${S}`, order: 1, _status: 'published' })
  const inv = r.doc
  h = await html('/uk/investments')
  check('проєкт на сторінці «Інвестиції»: назва, опис, фото', h.includes(`Invest ${S}`) && h.includes(`InvD1 ${S}`))
  check('кнопка без тексту отримує зрозумілий підпис (не сиру адресу)', new RegExp(`href="https://example.com/inv-${S}"[^>]*>Детальніше на сайті проєкту<`).test(h))
  check('порядок 1 — перед Mountain Residence', before(h, `Invest ${S}`, 'Mountain Residence'))
  await api('PATCH', `/api/investments/${inv.id}?locale=uk`, t.marketing, { buttonText: `InvBtn ${S}`, order: 99, _status: 'published' })
  h = await html('/uk/investments')
  check('текст кнопки і новий порядок (99 — після Mountain Residence)', h.includes(`>InvBtn ${S}<`) && before(h, 'Mountain Residence', `Invest ${S}`))
  r = await api('POST', '/api/investments?locale=uk', t.marketing, { title: `InvBad ${S}`, buttonText: 'Текст без посилання', _status: 'published' })
  if (r.doc?.id) cleanup.push(['investments', r.doc.id, t.marketing])
  check('текст кнопки без посилання не зберігається (400)', r.status === 400, String(r.status))
  await api('PATCH', `/api/investments/${inv.id}?locale=uk`, t.marketing, { _status: 'draft' })
  check('знятий з публікації проєкт зникає з сайту', !(await html('/uk/investments')).includes(`Invest ${S}`))

  // ------------------------------------------------------------------ Вакансії
  section('Вакансії (HR)')
  r = await created('vacancies', t.hr, {
    title: `Vac ${S}`,
    status: 'active',
    location: `Loc ${S}`,
    description: `VD1 ${S}\nVD2 ${S}`,
    responsibilities: rich(para(txt(`Resp ${S} `), link(`VLink ${S}`, { linkType: 'internal', doc: { relationTo: 'pages', value: about.id } }))),
    requirements: rich(para(txt(`Req ${S}`))),
    conditions: emptyRich(),
  })
  check('вакансію збережено', r.status === 201, JSON.stringify(r.json?.errors || r.json)?.slice(0, 300))
  const vac = r.doc
  h = await html('/uk/vacancies')
  const vPart = h.slice(h.indexOf(`id="vacancy-${vac?.id}"`), h.indexOf('</details>', h.indexOf(`id="vacancy-${vac?.id}"`)))
  check('активна вакансія на сайті: посада, локація, опис', vPart.includes(`Vac ${S}`) && vPart.includes(`Loc ${S}`) && vPart.includes(`VD1 ${S}`))
  check('обов’язки й вимоги з текстом, посилання веде на сторінку сайту', vPart.includes(`Resp ${S}`) && vPart.includes(`Req ${S}`) && vPart.includes(`href="/uk/about">VLink ${S}</a>`), (vPart.match(new RegExp(`<a[^>]*>VLink ${S}`)) || [''])[0])
  check('очищений розділ «Умови» не лишає порожнього заголовка', !vPart.includes('>Умови<'))
  check('вакансія у списку форми відгуку', new RegExp(`<option value="${vac?.id}"[^>]*>Vac ${S}</option>`).test(h))
  const vp = await get(`/uk/vacancies/${vac?.id}`)
  ld = jsonLd(vp.html).find((x) => x['@type'] === 'JobPosting')
  check('окрема сторінка вакансії: посада, тексти, кнопка відгуку', vp.status === 200 && vp.html.includes(`<h1>Vac ${S}</h1>`) && vp.html.includes(`Req ${S}`) && vp.html.includes(`?vacancy=${vac?.id}#apply`))
  check('вакансія в даних для Google Jobs (на своїй сторінці)', Boolean(ld && ld.title === `Vac ${S}` && ld.description.includes(`Resp ${S}`) && ld.url.endsWith(`/uk/vacancies/${vac?.id}`)))
  check('дані для Google не можуть «зламати» сторінку (символ < екрановано)', !/<script type="application\/ld\+json">[^<]*<br/.test(vp.html) && jsonLd(vp.html).every((x) => x['@type'] !== 'INVALID') && vp.html.includes(String.fromCharCode(92) + 'u003cbr'))
  check('сторінка вакансії є в sitemap.xml', (await html('/sitemap.xml')).includes(`/uk/vacancies/${vac?.id}</loc>`))
  await api('PATCH', `/api/vacancies/${vac.id}?locale=en`, t.hr, { title: `ENVac ${S}` })
  check('англійська назва вакансії на /en, решта тексту — українською (fallback)', (await html('/en/vacancies')).includes(`ENVac ${S}`) && (await html('/en/vacancies')).includes(`Resp ${S}`))
  await api('PATCH', `/api/vacancies/${vac.id}?locale=uk`, t.hr, { status: 'inactive' })
  h = await html('/uk/vacancies')
  check('неактивна вакансія зникає зі списку, форми і Google Jobs', !h.includes(`Vac ${S}`))
  check('сторінка неактивної вакансії — 404', (await get(`/uk/vacancies/${vac.id}`)).status === 404)
  check('гість не отримує неактивну вакансію через API', (await api('GET', `/api/vacancies/${vac.id}`)).status !== 200)
  check('маркетолог не може змінювати вакансії (403)', (await api('PATCH', `/api/vacancies/${vac.id}?locale=uk`, t.marketing, { status: 'active' })).status === 403)

  // ------------------------------------------------------------------ Контакти компанії
  section('Контакти компанії, футер, аналітика')
  const orig = { uk: (await api('GET', '/api/globals/site-settings?locale=uk&depth=0', t.marketing)).json, en: (await api('GET', '/api/globals/site-settings?locale=en&depth=0', t.marketing)).json }
  const setSettings = (data, locale = 'uk') => api('POST', `/api/globals/site-settings?locale=${locale}`, t.marketing, data)
  try {
    await setSettings({
      phone: '+380 99 123 45 67',
      email: `c${S}@example.com`,
      officeAddress: `Office ${S}`,
      officeMapsUrl: `https://maps.google.com/?q=${S}`,
      footerText: `Foot1 ${S}\nFoot2 ${S}`,
      legal: `Legal ${S}`,
      socials: [{ network: 'tiktok', url: `https://tiktok.com/@s${S}` }, { network: 'other', url: `https://blog.example.org/${S}` }],
      recruiter: { phone: '+380 50 111 22 33', telegram: `t.me/hr${S}`, instagram: `https://www.instagram.com/hr${S}/`, viber: '+380 50 111 22 33' },
    })
    await setSettings({ footerText: `FootEN ${S}`, officeAddress: `OfficeEN ${S}` }, 'en')
    h = await html('/uk')
    check('телефон і email компанії у футері всіх сторінок', h.includes('href="tel:+380991234567"') && h.includes(`href="mailto:c${S}@example.com"`) && (await html('/en/brands')).includes('href="tel:+380991234567"'))
    check('текст футера (з переносом рядка) і юридична інформація', new RegExp(`class="muted pre-line">Foot1 ${S}\\nFoot2 ${S}<`).test(h) && h.includes(`Legal ${S}`))
    check('текст футера окремо для кожної мови', (await html('/en')).includes(`FootEN ${S}`) && !(await html('/en')).includes(`Foot1 ${S}`))
    check('соцмережі у футері: TikTok і «Інше» з назвою домену', h.includes(`href="https://tiktok.com/@s${S}"`) && h.includes('>TikTok<') && h.includes('>blog.example.org<'))
    ld = jsonLd(h).find((x) => x['@type'] === 'Organization')
    check('дані для Google: організація з новими контактами', Boolean(ld && ld.telephone === '+380 99 123 45 67' && ld.email === `c${S}@example.com` && ld.sameAs?.length === 2))
    h = await html('/uk/contacts')
    check('сторінка «Контакти»: адреса офісу з посиланням на карту', h.includes(`href="https://maps.google.com/?q=${S}"`) && h.includes(`Office ${S}`) && (await html('/en/contacts')).includes(`OfficeEN ${S}`))
    h = await html('/uk/vacancies')
    check('контакти рекрутера: телефон, Viber', h.includes('href="tel:+380501112233"') && h.includes('viber://chat?number=%2B380501112233'))
    check('Telegram та Instagram рекрутера: будь-який формат → правильне посилання', h.includes(`href="https://t.me/hr${S}"`) && h.includes(`href="https://instagram.com/hr${S}"`) && !h.includes('instagram.com/instagram.com') && !h.includes('instagram.com/https'))
    await setSettings({ recruiter: { phone: '', telegram: '', instagram: '', viber: '' } })
    h = await html('/uk/vacancies')
    check('порожні контакти рекрутера — без порожнього заголовка', !h.includes('Зв’язатися з рекрутером') && !h.includes('Зв&#x27;язатися з рекрутером'))
    check('…і без порожнього блоку на сторінці з блоком «Контакти»', !(await html(`/uk/${slug}`)).includes('Контакти рекрутера'))

    await setSettings({ analytics: { gtmId: 'GTM-PARITY1', ga4Id: 'G-PARITY1234', metaPixelId: '1234567890123' } })
    h = await html('/uk')
    check('GTM, GA4 і Meta Pixel підключаються за ID з адмінки', h.includes('GTM-PARITY1') && h.includes('G-PARITY1234') && h.includes('1234567890123'))
    await setSettings({ analytics: { gtmId: '', ga4Id: '', metaPixelId: '' } })
    h = await html('/uk')
    check('очистили ID — лічильників на сайті немає', !h.includes('GTM-PARITY1') && !h.includes('G-PARITY1234') && !h.includes('googletagmanager'))
    check('ID з кодом усередині не зберігається (400)', (await setSettings({ analytics: { gtmId: "GTM-ABC');alert(1);//" } })).status === 400)
    check('небезпечне посилання соцмережі не зберігається (400)', (await setSettings({ socials: [{ network: 'instagram', url: 'javascript:alert(1)' }] })).status === 400)
    const guest = JSON.stringify((await api('GET', '/api/globals/site-settings?depth=0')).json)
    check('адреси для сповіщень не видні гостю через API', !guest.includes('hrEmail') && !guest.includes('inquiryEmail'))
    check('…але видні маркетологу в адмінці', JSON.stringify((await api('GET', '/api/globals/site-settings?depth=0', t.marketing)).json).includes('hrEmail'))
    check('HR не може змінювати контакти компанії (403)', (await api('POST', '/api/globals/site-settings?locale=uk', t.hr, { footerText: 'hack' })).status === 403)
  } finally {
    const pick = (o) => ({
      phone: o.phone,
      email: o.email,
      officeAddress: o.officeAddress,
      officeMapsUrl: o.officeMapsUrl,
      footerText: o.footerText,
      legal: o.legal,
      socials: (o.socials || []).map(({ network, url }) => ({ network, url })),
      recruiter: o.recruiter,
      analytics: o.analytics || { gtmId: '', ga4Id: '', metaPixelId: '' },
    })
    const back = await setSettings(pick(orig.uk))
    await setSettings({ footerText: orig.en.footerText, officeAddress: orig.en.officeAddress, legal: orig.en.legal }, 'en')
    check('демо-контакти компанії повернуто до початкового стану', back.status === 200 && (await html('/uk')).includes(orig.uk.phone))
  }

  // ------------------------------------------------------------------ Медіатека
  section('Медіатека: alt, точка фокусу, розміри')
  const fileRes = await fetch(`${BASE}${IMG.url}`)
  const fd = new FormData()
  fd.append('file', new Blob([await fileRes.arrayBuffer()], { type: 'image/jpeg' }), `parity-${S}.jpg`)
  fd.append('_payload', JSON.stringify({ alt: `AltUK ${S}` }))
  r = await api('POST', '/api/media?locale=uk', t.marketing, fd)
  if (r.doc?.id) cleanup.push(['media', r.doc.id, t.marketing])
  const up = r.doc
  check('маркетолог завантажує фото; створюються копії 800 і 1920 px у WebP', r.status === 201 && /\.webp$/.test(up?.sizes?.card?.filename || '') && /\.webp$/.test(up?.sizes?.large?.filename || ''), JSON.stringify(up?.sizes)?.slice(0, 200))
  await api('PATCH', `/api/media/${up.id}?locale=en`, t.marketing, { alt: `AltEN ${S}` })
  await api('PATCH', `/api/media/${up.id}?locale=uk`, t.marketing, { focalX: 17, focalY: 83 })
  r = await created('brands', t.marketing, { name: `MediaBrand ${S}`, category: 'spa', heroMedia: up.id, _status: 'published' })
  h = await html(`/uk/brands/${r.doc?.slug}`)
  check('alt українською на /uk і англійською на /en', h.includes(`alt="AltUK ${S}"`) && (await html(`/en/brands/${r.doc?.slug}`)).includes(`alt="AltEN ${S}"`))
  check('точка фокусу з адмінки → object-position на сайті', h.includes('object-position:17% 83%'))
  check('сайт віддає легкі копії (srcset 800w і 1920w), а не оригінал', /srcSet="[^"]*\.webp 800w, [^"]*\.webp 1920w"/i.test(h) && !new RegExp(`parity-${S}\\.jpg \\d+w`).test(h))
  check('фото бренду з карткою в списку з тим самим фокусом', (await html('/uk/brands?category=spa')).includes('object-position:17% 83%'))

  // ------------------------------------------------------------------ Меню
  section('Меню сайту')
  const coop = (await api('GET', '/api/pages?where[slug][equals]=cooperation&depth=0&locale=uk', t.marketing)).json.docs[0]
  try {
    await api('PATCH', `/api/pages/${coop.id}?locale=uk`, t.marketing, { _status: 'draft' })
    h = await html('/uk/about')
    const menus = (h.match(/<nav class="nav">[\s\S]*?<\/nav>/) || [''])[0] + (h.match(/<nav class="footer__nav">[\s\S]*?<\/nav>/) || [''])[0]
    check('сторінку «Співпраця» знято з публікації → пункт зникає з меню і футера', !menus.includes('href="/uk/cooperation"') && count(menus, 'href="/uk/about"') >= 2, `${menus.includes('href="/uk/cooperation"')} ${count(menus, 'href="/uk/about"')} ${menus.slice(-260)}`)
  } finally {
    await api('PATCH', `/api/pages/${coop.id}?locale=uk`, t.marketing, { _status: 'published' })
    check('опублікували знову → пункт меню повернувся', (await html('/uk')).includes('href="/uk/cooperation"') && (await get('/uk/cooperation')).status === 200)
  }

  // ------------------------------------------------------------------ Переадресації
  section('Переадресації (чекаємо до 75 секунд, поки оновиться кеш)')
  check('переадресації створено', redirNL.status === 201 && redirIcon.status === 201, `${redirNL.status} ${redirIcon.status}`)
  let g
  for (;;) {
    g = await get(`/old-${S}?utm_source=parity`)
    if ([301, 302].includes(g.status) || Date.now() - redirectsAt > 75000) break
    await sleep(3000)
  }
  check('стара адреса → 301 на нову; мова додається сама (/contacts → /uk/contacts)', g.status === 301 && /\/uk\/contacts(\?|$)/.test(g.location), `${g.status} ${g.location}`)
  check('мітки реклами (utm_source) зберігаються при переадресації', g.location.includes('utm_source=parity'), g.location)
  g = await get(`/iconic-${S}.html`)
  check('тимчасова переадресація — 302; адреса на «icon…» теж працює', g.status === 302 && g.location.endsWith('/uk/about'), `${g.status} ${g.location}`)
  check('маркетолог не може створювати переадресації (403)', (await api('POST', '/api/redirects', t.marketing, { from: `/m-${S}`, to: '/uk' })).status === 403)
  check('службові адреси (/admin, /api) перенаправити не можна', (await api('POST', '/api/redirects', t.admin, { from: '/admin/x', to: '/uk' })).status === 400)
} catch (err) {
  fail++
  failures.push(`Скрипт зупинився: ${err?.message}`)
  console.error(err)
} finally {
  // прибираємо тестові записи (у зворотному порядку: спершу ті, що посилаються на інші)
  for (const [collection, id, token] of cleanup.reverse()) await api('DELETE', `/api/${collection}/${id}`, token).catch(() => null)
}

console.log(`\nРезультат: ${pass} PASS, ${fail} FAIL`)
if (failures.length) console.log('Не пройдено:\n- ' + failures.join('\n- '))
process.exit(fail ? 1 : 0)
