// Автоматична перевірка сценаріїв розділу 14 ТЗ, форм, переадресацій і аналітики через REST API і HTML сайту.
// УВАГА: створює тестові дані (бренд, інвестпроєкт, вакансію, події) — запускайте на тестовій базі.
//   BASE=https://test.cartel.ua ADMIN_PW=… MARKETING_PW=… HR_PW=… node scripts/check-scenarios.mjs
// Потрібні демо-користувачі admin@ / marketing@ / hr@cartel.demo і демо-дані (npm run seed).
const BASE = process.env.BASE || 'http://localhost:3000'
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
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
}
const section = (t) => console.log(`\n=== ${t} ===`)
const stamp = Date.now().toString(36)

const login = async (role) => {
  const r = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `${role}@cartel.demo`, password: PW[role] }),
  })
  const j = await r.json()
  return j.token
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
  return { status: r.status, json }
}
const html = async (path, token) => {
  const r = await fetch(`${BASE}${path}`, { headers: token ? { cookie: `payload-token=${token}` } : {} })
  return r.text()
}
const pageBySlug = async (slug, token, locale = 'uk') => {
  const r = await api('GET', `/api/pages?where[slug][equals]=${slug}&depth=0&locale=${locale}&draft=true`, token)
  return r.json.docs[0]
}

const tokens = {
  admin: await login('admin'),
  marketing: await login('marketing'),
  hr: await login('hr'),
}

section('Ролі та доступи')
for (const role of ['admin', 'marketing', 'hr']) {
  check(`логін ${role}`, Boolean(tokens[role]))
  const me = await api('GET', '/api/users/me', tokens[role])
  check(`роль ${role} у /api/users/me`, me.json?.user?.role?.key === role, JSON.stringify(me.json?.user?.role)?.slice(0, 120))
  check(`права ролі ${role} приходять разом із користувачем`, Boolean(me.json?.user?.role?.name) && typeof me.json.user.role.permissions === 'object')
}
const t = tokens
check('гість: /api/applications → 403', (await api('GET', '/api/applications')).status === 403)
check('marketing: GET /api/applications → 403', (await api('GET', '/api/applications', t.marketing)).status === 403)
check('marketing: POST /api/applications → 403', (await api('POST', '/api/applications', t.marketing, { name: 'x', phone: '+380000000000' })).status === 403)
check('marketing: GET /api/resumes → 403', (await api('GET', '/api/resumes', t.marketing)).status === 403)
check('marketing: POST /api/vacancies → 403', (await api('POST', '/api/vacancies', t.marketing, { title: 'x', status: 'active' })).status === 403)
check('hr: GET /api/applications → 200', (await api('GET', '/api/applications', t.hr)).status === 200)
const anyPage = await pageBySlug('about', t.admin)
const anyBrand = (await api('GET', '/api/brands?limit=1&depth=0', t.admin)).json.docs[0]
check('hr: PATCH сторінки → 403', (await api('PATCH', `/api/pages/${anyPage.id}`, t.hr, { title: 'hack' })).status === 403)
check('hr: POST бренду → 403', (await api('POST', '/api/brands', t.hr, { name: 'hack', category: 'spa' })).status === 403)
check('hr: PATCH бренду → 403', (await api('PATCH', `/api/brands/${anyBrand.id}`, t.hr, { name: 'hack' })).status === 403)
check('hr: DELETE бренду → 403', (await api('DELETE', `/api/brands/${anyBrand.id}`, t.hr)).status === 403)
check('hr: POST /api/global/site-settings → 403', (await api('POST', '/api/globals/site-settings', t.hr, { phone: '1' })).status === 403)
check('hr: POST /api/media → 403', (await api('POST', '/api/media', t.hr, { alt: 'x' })).status === 403)
const usersAsMarketing = await api('GET', '/api/users', t.marketing)
check('marketing бачить лише свій акаунт у /api/users', usersAsMarketing.json?.totalDocs === 1 && usersAsMarketing.json.docs[0].email === 'marketing@cartel.demo')
const adminUser = (await api('GET', '/api/users?where[email][equals]=admin@cartel.demo', t.admin)).json.docs[0]
const mkUser = (await api('GET', '/api/users?where[email][equals]=marketing@cartel.demo', t.admin)).json.docs[0]
check('marketing не може редагувати чужий акаунт', (await api('PATCH', `/api/users/${adminUser.id}`, t.marketing, { name: 'hack' })).status === 403)
const roles = Object.fromEntries((await api('GET', '/api/roles?limit=100&depth=0', t.admin)).json.docs.map((r) => [r.key || r.name, r]))
const selfRole = await api('PATCH', `/api/users/${mkUser.id}`, t.marketing, { role: roles.admin.id, name: 'Маркетолог' })
const selfRoleNow = (await api('GET', '/api/users/me', t.marketing)).json?.user?.role?.key
check('marketing не може підвищити собі роль', selfRole.status === 200 && selfRoleNow === 'marketing', `status ${selfRole.status}, role ${selfRoleNow}`)
check('гість: /api/users → 403', (await api('GET', '/api/users')).status === 403)
check('гість не може створити сторінку', (await api('POST', '/api/pages', null, { title: 'x' })).status === 403)

section('Власні ролі: адміністратор створює роль і дає доступ до розділів')
{
  const loginAs = async (email, password) =>
    (await (await fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()).token
  const none = { pages: 'none', brands: 'none', investments: 'none', media: 'none', settings: 'none', inquiries: 'none', vacancies: 'none', applications: 'none', redirects: 'none' }
  check('стандартні ролі є: Адміністратор, Маркетинг, HR', Boolean(roles.admin?.fullAccess && roles.marketing && roles.hr))
  check('marketing не бачить чужих ролей (лише свою)', (await api('GET', '/api/roles?limit=100', t.marketing)).json?.docs?.map((r) => r.key).join() === 'marketing')
  check('гість не бачить ролей', [401, 403].includes((await api('GET', '/api/roles')).status))
  check('marketing не може створити роль (403)', (await api('POST', '/api/roles', t.marketing, { name: `Hack ${stamp}`, fullAccess: true })).status === 403)
  check('marketing не може змінити свою роль (403)', (await api('PATCH', `/api/roles/${roles.marketing.id}`, t.marketing, { fullAccess: true })).status === 403)

  const role = await api('POST', '/api/roles', t.admin, { name: `Контент ${stamp}`, permissions: { ...none, pages: 'edit', brands: 'read' } })
  check('адмін створює роль «Контент»: сторінки — редагування, бренди — перегляд', role.status === 201, JSON.stringify(role.json?.errors || '').slice(0, 200))
  const roleID = role.json?.doc?.id
  const email = `content-${stamp}@cartel.demo`
  const user = await api('POST', '/api/users', t.admin, { name: `Контент ${stamp}`, email, password: 'Role-Test-12345', role: roleID })
  check('адмін створює користувача з цією роллю', user.status === 201, JSON.stringify(user.json?.errors || '').slice(0, 200))
  const ct = await loginAs(email, 'Role-Test-12345')
  check('новий користувач входить', Boolean(ct))
  const draftBrand = await api('POST', '/api/brands?locale=uk', t.marketing, { name: `Роль-чернетка ${stamp}`, category: 'spa' })
  // власна тестова сторінка: сторінки з демо-даних у цей момент може редагувати хтось інший
  const rolePage = (await api('POST', '/api/pages?locale=uk', t.admin, { title: `Роль-сторінка ${stamp}`, slug: `role-page-${stamp}`, layout: [], _status: 'published' })).json?.doc

  const edit = await api('PATCH', `/api/pages/${rolePage?.id}?locale=uk`, ct, { title: `Роль-сторінка змінена ${stamp}`, _status: 'published' })
  check('сторінки (редагування): може змінити сторінку', edit.status === 200, `${edit.status} ${JSON.stringify(edit.json?.errors || '').slice(0, 200)}`)
  check('сторінки: бачить історію версій', (await api('GET', `/api/pages/versions?limit=1`, ct)).status === 200)
  check('бренди (перегляд): бачить чернетку бренду', (await api('GET', `/api/brands/${draftBrand.json?.doc?.id}?draft=true`, ct)).status === 200)
  check('бренди (перегляд): змінити не може (403)', (await api('PATCH', `/api/brands/${anyBrand.id}?locale=uk`, ct, { name: 'hack' })).status === 403)
  check('бренди (перегляд): створити не може (403)', (await api('POST', '/api/brands?locale=uk', ct, { name: 'hack', category: 'spa' })).status === 403)
  check('бренди (перегляд): видалити не може (403)', (await api('DELETE', `/api/brands/${anyBrand.id}`, ct)).status === 403)
  check('інвестиції (немає доступу): чернеток не бачить, змінити не може', (await api('POST', '/api/investments?locale=uk', ct, { title: 'hack' })).status === 403)
  check('медіатека (немає доступу): завантажити не може (403)', (await api('POST', '/api/media', ct, { alt: 'x' })).status === 403)
  check('заявки кандидатів (немає доступу): 403', (await api('GET', '/api/applications', ct)).status === 403)
  check('резюме (немає доступу): 403', (await api('GET', '/api/resumes', ct)).status === 403)
  check('звернення (немає доступу): 403', (await api('GET', '/api/inquiries', ct)).status === 403)
  check('вакансії (немає доступу): бачить лише активні, як гість', (await api('GET', '/api/vacancies?limit=100', ct)).json?.docs?.every((v) => v.status === 'active'))
  check('контакти компанії (немає доступу): змінити не може, адреси сповіщень не бачить', (await api('POST', '/api/globals/site-settings', ct, { phone: '1' })).status === 403 && !JSON.stringify((await api('GET', '/api/globals/site-settings', ct)).json).includes('hrEmail'))
  check('переадресації (немає доступу): створити не може (403)', (await api('POST', '/api/redirects', ct, { from: `/r-${stamp}`, to: '/uk' })).status === 403)
  check('користувачі: бачить лише себе', (await api('GET', '/api/users', ct)).json?.totalDocs === 1)
  check('ролі: створити не може (403)', (await api('POST', '/api/roles', ct, { name: 'x' })).status === 403)
  check('власну роль собі змінити не може', (await api('PATCH', `/api/users/${user.json?.doc?.id}`, ct, { role: roles.admin.id })).status === 200 && (await api('GET', '/api/users/me', ct)).json?.user?.role?.id === roleID)
  check('попередній перегляд чернеток сторінок працює (є доступ до сторінок)', (await fetch(`${BASE}/uk/about?preview=1`, { headers: { cookie: `payload-token=${ct}` } })).status === 200)

  // зміна прав діє одразу, без повторного входу
  await api('PATCH', `/api/roles/${roleID}`, t.admin, { permissions: { ...none, pages: 'read', brands: 'edit', applications: 'read', redirects: 'edit' } })
  check('права змінено → одразу: сторінки тепер лише перегляд (403 на зміну)', (await api('PATCH', `/api/pages/${rolePage?.id}?locale=uk`, ct, { title: 'hack', _status: 'published' })).status === 403)
  check('…бренди тепер можна редагувати', (await api('PATCH', `/api/brands/${draftBrand.json?.doc?.id}?locale=uk`, ct, { cardDescription: 'ok' })).status === 200)
  check('…заявки (перегляд): бачить список, але змінити не може', (await api('GET', '/api/applications', ct)).status === 200 && (await api('POST', '/api/applications', ct, { name: 'x', phone: '+380000000000' })).status === 403)
  const rr = await api('POST', '/api/redirects', ct, { from: `/role-${stamp}`, to: '/uk' })
  check('…переадресації (редагування): може створити', rr.status === 201)
  if (rr.json?.doc?.id) await api('DELETE', `/api/redirects/${rr.json.doc.id}`, t.admin)

  // захист від помилок
  const del = await api('DELETE', `/api/roles/${roleID}`, t.admin)
  check('роль, яку мають користувачі, видалити не можна (400)', del.status === 400, String(del.status))
  check('роль адміністратора видалити не можна (400)', (await api('DELETE', `/api/roles/${roles.admin.id}`, t.admin)).status === 400)
  await api('PATCH', `/api/roles/${roles.admin.id}`, t.admin, { fullAccess: false })
  check('з ролі адміністратора не можна зняти повний доступ', (await api('GET', `/api/roles/${roles.admin.id}`, t.admin)).json?.fullAccess === true && (await api('GET', '/api/users', t.admin)).status === 200)
  await api('PATCH', `/api/users/${adminUser.id}`, t.admin, { role: roles.hr.id })
  check('адміністратор не може змінити власну роль (не лишиться без доступу)', (await api('GET', '/api/users/me', t.admin)).json?.user?.role?.key === 'admin')
  check('службову позначку ролі не можна підробити через API', (await api('POST', '/api/roles', t.admin, { name: `Key ${stamp}`, key: 'admin2' })).json?.doc?.key == null)
  const keyRole = (await api('GET', `/api/roles?where[name][equals]=Key ${stamp}`, t.admin)).json?.docs?.[0]
  if (keyRole) await api('DELETE', `/api/roles/${keyRole.id}`, t.admin)

  // повний доступ для власної ролі
  await api('PATCH', `/api/roles/${roleID}`, t.admin, { fullAccess: true })
  check('власна роль із «Повним доступом»: бачить користувачів і ролі', (await api('GET', '/api/users', ct)).json?.totalDocs > 1 && (await api('GET', '/api/roles', ct)).json?.totalDocs >= 4)
  await api('PATCH', `/api/roles/${roleID}`, t.admin, { fullAccess: false, permissions: none })
  check('зняли всі права → нічого не може, але сайт для нього працює як для гостя', (await api('GET', '/api/users', ct)).json?.totalDocs === 1 && (await api('PATCH', `/api/brands/${anyBrand.id}?locale=uk`, ct, { name: 'hack' })).status === 403 && (await fetch(`${BASE}/uk`)).status === 200)

  // прибирання
  await api('DELETE', `/api/users/${user.json?.doc?.id}`, t.admin)
  check('після видалення користувача роль можна видалити', (await api('DELETE', `/api/roles/${roleID}`, t.admin)).status === 200)
  if (draftBrand.json?.doc?.id) await api('DELETE', `/api/brands/${draftBrand.json.doc.id}`, t.admin)
  if (rolePage?.id) await api('DELETE', `/api/pages/${rolePage.id}`, t.admin)
}

section('Бренд: створення маркетологом, єдине джерело контактів')
const brandName = `Ресторан Тестовий Шеф ${stamp}`
const created = await api('POST', '/api/brands?locale=uk', t.marketing, {
  name: brandName,
  category: 'restaurants',
  order: 1,
  phone: '+380 11 111 11 11',
  address: 'м. Київ, тестова адреса 1',
  mapsUrl: 'https://maps.google.com/?q=50.45,30.52',
  lat: 50.45,
  lng: 30.52,
  menuUrl: 'https://example.com/test-menu',
  _status: 'published',
})
const brand = created.json?.doc
check('marketing створює бренд', created.status === 201, `status ${created.status} ${JSON.stringify(created.json?.errors || '')}`)
check('slug з транслітерацією', brand?.slug === `restoran-testovyi-shef-${stamp}`, brand?.slug)
let brandsHTML = await html('/uk/brands')
let contactsHTML = await html('/uk/contacts')
check('бренд з’явився в /uk/brands', brandsHTML.includes(brandName))
check('бренд з’явився в таблиці /uk/contacts', contactsHTML.includes(brandName) && contactsHTML.includes('+380 11 111 11 11'))
check('телефон клікабельний (tel:)', contactsHTML.includes('href="tel:+380111111111"'))
let brandHTML = await html(`/uk/brands/${brand.slug}`)
check('сторінка бренду відкривається', brandHTML.includes(brandName) && brandHTML.includes('test-menu'))
check('карта OpenStreetMap на сторінці бренду', brandHTML.includes('openstreetmap.org/export/embed.html'))
await api('PATCH', `/api/brands/${brand.id}?locale=uk`, t.marketing, { phone: '+380 22 222 22 22', _status: 'published' })
contactsHTML = await html('/uk/contacts')
brandHTML = await html(`/uk/brands/${brand.slug}`)
check('новий телефон у /uk/contacts', contactsHTML.includes('+380 22 222 22 22') && !contactsHTML.includes('+380 11 111 11 11'))
check('новий телефон на сторінці бренду', brandHTML.includes('+380 22 222 22 22'))
const draftBrand = await api('POST', '/api/brands?locale=uk', t.marketing, { name: `Чернетка бренду ${stamp}`, category: 'spa' })
check('бренд-чернетка створений', draftBrand.status === 201 && draftBrand.json?.doc?._status === 'draft', draftBrand.json?.doc?._status)
check('бренд-чернетка не видно на сайті', !(await html('/uk/brands')).includes(`Чернетка бренду ${stamp}`))
check('бренд-чернетка не видно гостю через API', (await api('GET', `/api/brands/${draftBrand.json?.doc?.id}`)).status !== 200)
check('кнопка «Меню» тільки для ресторанів: є в ресторані', brandHTML.includes('>Меню<'))
const hotelHTML = await html('/uk/brands/hotel-hirskyi')
check('готель: телефон рецепції і «Забронювати»', hotelHTML.includes('Телефон рецепції') && hotelHTML.includes('Забронювати'))

section('Інвестиції: новий проєкт і перестановка блоків')
const inv = await api('POST', '/api/investments?locale=uk', t.marketing, {
  title: `Тестовий інвестпроєкт ${stamp}`,
  description: 'Опис тестового проєкту',
  buttonText: 'Перейти',
  buttonUrl: 'https://example.com/invest-test',
  order: 20,
  _status: 'published',
})
check('marketing створює інвестпроєкт', inv.status === 201)
let invHTML = await html('/uk/investments')
check('проєкт з’явився на /uk/investments', invHTML.includes(`Тестовий інвестпроєкт ${stamp}`) && invHTML.includes('Mountain Residence'))
const invPage = await pageBySlug('investments', t.marketing)
const types = invPage.layout.map((b) => b.blockType)
const [h, ...rest] = invPage.layout
const reordered = [h, ...rest.reverse()]
const upd = await api('PATCH', `/api/pages/${invPage.id}?locale=uk`, t.marketing, { layout: reordered, _status: 'published' })
check('перестановка блоків збережена', upd.status === 200, `${types.join(',')} → ${reordered.map((b) => b.blockType).join(',')}`)
invHTML = await html('/uk/investments')
const ctaFirst = reordered.findIndex((b) => b.blockType === 'cta') < reordered.findIndex((b) => b.blockType === 'investment')
const before = (h, x, y) => h.indexOf(x) > 0 && h.indexOf(y) > 0 && h.indexOf(x) < h.indexOf(y)
check('порядок блоків на сайті змінився (UA)', ctaFirst ? before(invHTML, 'Обговорити інвестиції', 'Інвестиційні проєкти') : before(invHTML, 'Інвестиційні проєкти', 'Обговорити інвестиції'))
const invEN = await html('/en/investments')
check('після перестановки EN-тексти збереглися і порядок той самий', ctaFirst ? before(invEN, 'Discuss investments', 'Investment projects') : before(invEN, 'Investment projects', 'Discuss investments'))

section('Заміна медіа в Hero головної')
const anyMedia = (await api('GET', '/api/media?limit=1&where[mimeType][equals]=image/jpeg')).json?.docs?.[0]
const existing = await fetch(`${BASE}${anyMedia?.url}`)
const fd = new FormData()
fd.append('file', new Blob([await existing.arrayBuffer()], { type: 'image/jpeg' }), `new-hero-${stamp}.jpg`)
fd.append('_payload', JSON.stringify({ alt: 'Нове фото hero' }))
const media = await api('POST', '/api/media', t.marketing, fd)
check('marketing завантажує фото', media.status === 201, `status ${media.status}`)
const home = await pageBySlug('home', t.marketing)
home.layout[0].media = media.json.doc.id
await api('PATCH', `/api/pages/${home.id}?locale=uk`, t.marketing, { layout: home.layout, _status: 'published' })
const homeHTML = await html('/uk')
check('нове фото в Hero на /uk', homeHTML.includes(`new-hero-${stamp}`))
check('нове фото в Hero на /en (медіа спільне)', (await html('/en')).includes(`new-hero-${stamp}`))

section('Signature Events: нова подія + окреме редагування UA/EN')
const about = await pageBySlug('about', t.marketing)
const evBlock = about.layout.find((b) => b.blockType === 'signatureEvents')
evBlock.events.push({ title: `Нова подія ${stamp}`, date: '2026', description: 'Опис нової події', images: [media.json.doc.id] })
const evSave = await api('PATCH', `/api/pages/${about.id}?locale=uk`, t.marketing, { layout: about.layout, _status: 'published' })
check('подію додано', evSave.status === 200)
check('подія на /uk/about', (await html('/uk/about')).includes(`Нова подія ${stamp}`))
const aboutEN = await pageBySlug('about', t.marketing, 'en')
const evEN = aboutEN.layout.find((b) => b.blockType === 'signatureEvents')
evEN.events[evEN.events.length - 1].title = `New event ${stamp}`
aboutEN.title = 'About CARTEL'
await api('PATCH', `/api/pages/${about.id}?locale=en`, t.marketing, { title: aboutEN.title, layout: aboutEN.layout, _status: 'published' })
const ukAbout = await html('/uk/about')
const enAbout = await html('/en/about')
check('EN-версія події збережена', enAbout.includes(`New event ${stamp}`))
check('UA-версія не змінилась після редагування EN', ukAbout.includes(`Нова подія ${stamp}`) && !ukAbout.includes(`New event ${stamp}`))
check('EN заголовки інших блоків на місці', enAbout.includes('Hospitality philosophy') && ukAbout.includes('Філософія гостинності'))

section('Чернетки та публікація')
const a1 = await pageBySlug('about', t.marketing)
const originalHeading = a1.layout[0].heading
a1.layout[0].heading = `ЧЕРНЕТКА ${stamp}`
const d1 = await api('PATCH', `/api/pages/${a1.id}?locale=uk&draft=true`, t.marketing, { layout: a1.layout, _status: 'draft' })
check('чернетку збережено', d1.status === 200)
check('гість не бачить чернетку на сайті', !(await html('/uk/about')).includes(`ЧЕРНЕТКА ${stamp}`) && (await html('/uk/about')).includes(originalHeading))
check('гість з ?preview=1 без логіна не бачить чернетку', !(await html('/uk/about?preview=1')).includes(`ЧЕРНЕТКА ${stamp}`))
check('HR з ?preview=1 не бачить чернетку', !(await html('/uk/about?preview=1', t.hr)).includes(`ЧЕРНЕТКА ${stamp}`))
check('маркетолог бачить чернетку в превью', (await html('/uk/about?preview=1', t.marketing)).includes(`ЧЕРНЕТКА ${stamp}`))
const guestDraftAPI = await api('GET', `/api/pages/${a1.id}?draft=true&locale=uk`)
check('гість не отримує чернетку через API (?draft=true)', guestDraftAPI.json?.layout?.[0]?.heading !== `ЧЕРНЕТКА ${stamp}`, guestDraftAPI.json?.layout?.[0]?.heading)
const pub = await api('PATCH', `/api/pages/${a1.id}?locale=uk`, t.marketing, { layout: a1.layout, _status: 'published' })
check('публікація', pub.status === 200)
check('після публікації зміни видно гостю', (await html('/uk/about')).includes(`ЧЕРНЕТКА ${stamp}`))

section('Історія версій і відновлення')
const versions = await api('GET', `/api/pages/versions?where[parent][equals]=${a1.id}&sort=-updatedAt&limit=50&depth=0&locale=uk`, t.marketing)
check('список версій доступний маркетологу', versions.status === 200 && versions.json.totalDocs > 2, `${versions.json?.totalDocs} версій`)
check('гість не бачить версії', (await api('GET', `/api/pages/versions`)).status === 403)
check('HR не бачить версії сторінок', (await api('GET', `/api/pages/versions`, t.hr)).status === 403)
const old = versions.json.docs.find((v) => v.version.layout?.[0]?.heading === originalHeading && v.version._status === 'published')
check('знайдено попередню опубліковану версію', Boolean(old))
const restored = await api('POST', `/api/pages/versions/${old.id}`, t.marketing)
check('restoreVersion виконано', restored.status === 200, `status ${restored.status}`)
const afterRestore = await pageBySlug('about', t.marketing)
check('у документі відновлено попередній заголовок', afterRestore.layout[0].heading === originalHeading, afterRestore.layout[0].heading)
const restoredHTML = await html('/uk/about')
check('після відновлення сайт показує попередню версію', restoredHTML.includes(originalHeading) && !restoredHTML.includes(`ЧЕРНЕТКА ${stamp}`), `status ${afterRestore._status}`)

section('HR: вакансії')
const vac = await api('POST', '/api/vacancies?locale=uk', t.hr, { title: `Бармен ${stamp}`, location: 'Київ', status: 'active', description: 'Тест' })
check('HR створює і публікує вакансію', vac.status === 201)
check('вакансія на /uk/vacancies', (await html('/uk/vacancies')).includes(`Бармен ${stamp}`))
const dup = await api('POST', `/api/vacancies/${vac.json.doc.id}/duplicate?locale=uk`, t.hr, {})
check('дублювання вакансії', dup.status === 201 || dup.status === 200, `status ${dup.status}`)
const dupDoc = dup.json?.doc
check('копія створюється неактивною з позначкою «(копія)»', dupDoc?.status === 'inactive' && String(dupDoc?.title).includes('(копія)'), `${dupDoc?.status} / ${dupDoc?.title}`)
await api('PATCH', `/api/vacancies/${vac.json.doc.id}`, t.hr, { status: 'inactive' })
check('після деактивації вакансії немає на сайті', !(await html('/uk/vacancies')).includes(`Бармен ${stamp}`))
check('деактивована вакансія залишилась у HR', (await api('GET', `/api/vacancies/${vac.json.doc.id}`, t.hr)).status === 200)
check('гість не отримує неактивну вакансію через API', (await api('GET', `/api/vacancies/${vac.json.doc.id}`)).status !== 200)
const guestVac = await api('GET', '/api/vacancies?limit=100')
check('гість через API бачить лише активні', guestVac.json.docs.every((v) => v.status === 'active'), `${guestVac.json.totalDocs} шт.`)
await api('PATCH', `/api/vacancies/${vac.json.doc.id}`, t.hr, { status: 'archived' })
check('архівування', (await api('GET', `/api/vacancies/${vac.json.doc.id}`, t.hr)).json?.status === 'archived')
const vacVersions = await api('GET', `/api/vacancies/versions?where[parent][equals]=${vac.json.doc.id}`, t.hr)
check('історія версій вакансії', vacVersions.status === 200 && vacVersions.json.totalDocs >= 3, `${vacVersions.json?.totalDocs}`)
check('inactive з сиду не видно на сайті', !(await html('/uk/vacancies')).includes('Су-шеф'))

section('Контакти компанії (global)')
const s1 = await api('POST', '/api/globals/site-settings?locale=uk', t.marketing, { phone: '+380 33 333 33 33' })
check('marketing змінює загальний телефон', s1.status === 200)
const footer = await html('/uk/contacts')
check('новий телефон у футері і на /contacts', footer.includes('+380 33 333 33 33') && footer.includes('href="tel:+380333333333"'))
await api('POST', '/api/globals/site-settings?locale=uk', t.marketing, { phone: '+380 00 000 00 00' })


section('Звернення (форми «Співпраця» і «Контакти»)')
check('гість: /api/inquiries → 403', (await api('GET', '/api/inquiries')).status === 403)
check('hr: /api/inquiries → 403', (await api('GET', '/api/inquiries', t.hr)).status === 403)
check('marketing: /api/inquiries → 200', (await api('GET', '/api/inquiries', t.marketing)).status === 200)
const coopHTML = await html('/uk/cooperation')
check('на /uk/cooperation є форма звернення', coopHTML.includes('data-testid="inquiry-form"') && coopHTML.includes('Запропонувати співпрацю'))
check('на /uk/contacts є форма звернення', (await html('/uk/contacts')).includes('data-testid="inquiry-form"'))
check('англійська форма звернення', (await html('/en/cooperation')).includes('Your proposal'))

section('Переадресації зі старих адрес')
const r1 = await fetch(`${BASE}/about-us`, { redirect: 'manual' })
check('/about-us → 301 на /uk/about (з сиду)', r1.status === 301 && (r1.headers.get('location') || '').endsWith('/uk/about'), `${r1.status} ${r1.headers.get('location')}`)
const r1b = await fetch(`${BASE}/About-Us/?utm=1`)
check('регістр і слеш не заважають, параметри (utm) зберігаються', r1b.url.endsWith('/uk/about?utm=1'), r1b.url)
check('marketing не може створювати переадресації', (await api('POST', '/api/redirects', t.marketing, { from: '/x', to: '/uk' })).status === 403)
check('заборонено перенаправляти /admin', (await api('POST', '/api/redirects', t.admin, { from: '/admin/x', to: '/uk' })).status === 400)
check('заборонено перенаправляти на ту саму адресу', (await api('POST', '/api/redirects', t.admin, { from: '/same', to: '/same' })).status === 400)
const newRedirect = await api('POST', '/api/redirects', t.admin, { from: `https://cartel.ua/Old-${stamp}.html`, to: '/uk/brands', permanent: false })
check('адмін створює переадресацію (повна URL нормалізується)', newRedirect.status === 201 && newRedirect.json.doc.from === `/old-${stamp}.html`, newRedirect.json?.doc?.from)
let applied = false
for (let i = 0; i < 16 && !applied; i++) {
  const r = await fetch(`${BASE}/old-${stamp}.html`, { redirect: 'manual' })
  applied = r.status === 302 && (r.headers.get('location') || '').endsWith('/uk/brands')
  if (!applied) await new Promise((res) => setTimeout(res, 5000))
}
check('нова переадресація (302) діє протягом хвилини', applied)
await api('DELETE', `/api/redirects/${newRedirect.json.doc.id}`, t.admin)
check('звичайні сторінки не зачеплено', (await fetch(`${BASE}/uk/about`, { redirect: 'manual' })).status === 200)

section('Аналітика (GTM, GA4, Meta Pixel)')
check('неправильний GTM ID відхиляється', (await api('POST', '/api/globals/site-settings', t.marketing, { analytics: { gtmId: 'abc' } })).status === 400)
check('неправильний Pixel ID відхиляється', (await api('POST', '/api/globals/site-settings', t.marketing, { analytics: { metaPixelId: '12ab' } })).status === 400)
const an = await api('POST', '/api/globals/site-settings', t.marketing, { analytics: { gtmId: 'GTM-TEST123', ga4Id: 'G-TEST12345', metaPixelId: '1234567890' } })
check('маркетолог вмикає лічильники', an.status === 200)
const anHTML = await html('/uk')
check('на сайті підключено GTM, GA4 і Meta Pixel', anHTML.includes('GTM-TEST123') && anHTML.includes('G-TEST12345') && anHTML.includes("fbq('init','1234567890')"))
await api('POST', '/api/globals/site-settings', t.marketing, { analytics: { gtmId: '', ga4Id: '', metaPixelId: '' } })
check('після очищення лічильників їх немає на сайті', !(await html('/uk')).includes('googletagmanager'))

section('Favicon і SEO-файли')
check('favicon /icon.svg', (await fetch(`${BASE}/icon.svg`)).status === 200)
check('sitemap.xml', (await html('/sitemap.xml')).includes('<loc>'))
check('robots.txt', (await html('/robots.txt')).includes('Sitemap:'))

console.log(`\nРезультат: ${pass} PASS, ${fail} FAIL`)
if (failures.length) console.log('Не пройшли:\n - ' + failures.join('\n - '))
process.exit(fail ? 1 : 0)
