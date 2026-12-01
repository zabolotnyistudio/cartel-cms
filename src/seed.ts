/**
 * Демо-дані: npm run seed
 * Нічого не робить, якщо в базі вже є користувачі.
 * Створює демо-контент для тестування: 9 брендів, 2 інвестпроєкти, 7 вакансій, заявки, звернення, сторінки.
 * Фото — з Unsplash (вільна ліцензія), без інтернету або з SEED_PHOTOS=false — заглушки.
 * Факти про CARTEL (цифри, цитати, контакти) позначені «(приклад)»: реальний контент CARTEL вносить сам.
 */
import config from '@payload-config'
import crypto from 'crypto'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'

import { ensureDefaultRoles } from './collections/Roles'

type Lang = 'uk' | 'en'
type Data = Record<string, unknown>

// ---------- допоміжні функції ----------

const password = (envName: string) => process.env[envName] || crypto.randomBytes(9).toString('base64url')

/** Простий rich text (Lexical) з абзаців */
const paragraph = (text: string) => ({
  type: 'paragraph',
  format: '',
  indent: 0,
  version: 1,
  direction: 'ltr',
  textFormat: 0,
  textStyle: '',
  children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }],
})
const root = (children: unknown[]) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
})
const rich = (...paragraphs: string[]) => root(paragraphs.map(paragraph))
const bullets = (...items: string[]) =>
  root([
    {
      type: 'list',
      listType: 'bullet',
      tag: 'ul',
      start: 1,
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: items.map((text, i) => ({
        type: 'listitem',
        value: i + 1,
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }],
      })),
    },
  ])

/**
 * Переносить id рядків масивів/блоків зі створеного (UA) документа в англійські дані.
 * Без цього оновлення EN створило б нові рядки і стерло б українські тексти.
 */
const withIds = (en: unknown, created: unknown): unknown => {
  if (Array.isArray(en) && Array.isArray(created)) {
    return en.map((item, i) => {
      const source = created[i]
      if (item && typeof item === 'object' && source && typeof source === 'object' && 'id' in source) {
        return { ...(withIds(item, source) as Data), id: (source as Data).id }
      }
      return item
    })
  }
  if (en && typeof en === 'object' && created && typeof created === 'object' && !Array.isArray(en)) {
    const out: Data = {}
    for (const [key, value] of Object.entries(en as Data)) out[key] = withIds(value, (created as Data)[key])
    return out
  }
  return en
}

type Slug = 'pages' | 'brands' | 'investments' | 'vacancies'

/** Створює документ українською та додає англійську версію. */
const createBilingual = async (payload: Payload, collection: Slug, build: (l: Lang) => Data) => {
  const doc = await payload.create({
    collection,
    data: build('uk') as never,
    locale: 'uk',
    depth: 0,
    overrideAccess: true,
  })
  await payload.update({
    collection,
    id: doc.id,
    data: withIds(build('en'), doc) as never,
    locale: 'en',
    depth: 0,
    overrideAccess: true,
  })
  return doc
}

// ---------- зображення ----------

/**
 * Демо-фото з Unsplash (вільна ліцензія https://unsplash.com/license — можна використовувати без оплати й атрибуції).
 * Це лише приклади для тестування: перед запуском сайту CARTEL замінює їх своїми фото.
 * Без інтернету або з SEED_PHOTOS=false замість фото генеруються картинки-заглушки.
 */
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=2000&q=78&fm=jpg&fit=max`

const download = async (url: string): Promise<Buffer> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const raw = Buffer.from(await res.arrayBuffer())
  return sharp(raw).rotate().resize({ width: 2000, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer()
}

/** Картинка-заглушка 1600×1000: м’який градієнт, гори і підпис у центрі (не обрізається на картках). */
const placeholder = async (label: string, hue: number) => {
  const ridge = (y: number, amp: number, seed: number) => {
    const pts: string[] = []
    for (let x = 0; x <= 1600; x += 80) {
      const v = Math.sin((x + seed * 137) / 170) * amp + Math.sin((x + seed * 53) / 61) * amp * 0.35
      pts.push(`${x},${(y + v).toFixed(1)}`)
    }
    return `M0,1000 L${pts.join(' L')} L1600,1000 Z`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="hsl(${hue},22%,18%)"/><stop offset="1" stop-color="hsl(${(hue + 25) % 360},30%,46%)"/>
      </linearGradient>
      <radialGradient id="sun" cx="0.68" cy="0.42" r="0.35">
        <stop offset="0" stop-color="hsla(40,80%,85%,0.55)"/><stop offset="1" stop-color="hsla(40,80%,85%,0)"/>
      </radialGradient>
    </defs>
    <rect width="1600" height="1000" fill="url(#sky)"/>
    <rect width="1600" height="1000" fill="url(#sun)"/>
    <path d="${ridge(560, 70, 1)}" fill="hsla(${hue},25%,30%,0.55)"/>
    <path d="${ridge(680, 55, 2)}" fill="hsla(${hue},25%,20%,0.7)"/>
    <path d="${ridge(800, 40, 3)}" fill="hsla(${hue},25%,12%,0.85)"/>
    <text x="800" y="470" text-anchor="middle" font-family="Georgia, serif" font-size="46" fill="rgba(255,255,255,0.88)">${label}</text>
    <text x="800" y="520" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="rgba(255,255,255,0.6)" letter-spacing="8">CARTEL · DEMO</text>
  </svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer()
}

/** Мінімальний коректний PDF — резюме для демо-заявок. */
const demoPDF = (title: string) => {
  const text = title.replace(/[^\x20-\x7E]/g, '').replace(/[()\\]/g, '')
  const stream = `BT /F1 20 Tf 60 770 Td (${text}) Tj 0 -32 Td /F1 12 Tf (Demo resume generated by the seed script.) Tj ET`
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

const L = (l: Lang) => (uk: string, en: string) => (l === 'uk' ? uk : en)

// ---------- сид ----------

const seed = async () => {
  const payload = await getPayload({ config })

  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })
  if (totalDocs > 0) {
    payload.logger.info('У базі вже є користувачі — сид пропущено.')
    return
  }
  // Користувачі створюються останніми: якщо сид перервався, паролі ще не видані, а база заповнена частково
  const leftovers = await payload.count({ collection: 'pages', overrideAccess: true })
  if (leftovers.totalDocs > 0) {
    payload.logger.error('База заповнена частково (попередній запуск сиду перервався). Очистіть базу і запустіть npm run seed ще раз.')
    process.exitCode = 1
    return
  }

  // ключ, id фото Unsplash, підпис заглушки, alt uk, alt en, відтінок заглушки, фокус-точка (x,y у %)
  type Img = [string, string, string, string, string, number, [number, number]?]
  const imageList: Img[] = [
    ['home', '1506905925346-21bda4d32df4', 'Hospitality', 'Гори над хмарами на світанку', 'Mountains above the clouds at sunrise', 30],
    ['about', '1414235077428-338989a2e8c0', 'Our story', 'Сервірування столу в ресторані', 'Table setting in a restaurant', 20],
    ['brands', '1564501049412-61c2a3083791', 'Our brands', 'Басейн готелю ввечері', 'Hotel pool in the evening', 200],
    ['invest', '1600585154340-be6161a56a0c', 'Investments', 'Сучасна вілла в сутінках', 'Modern villa at dusk', 150],
    ['coop', '1519167758481-83f550bb49b3', 'Cooperation', 'Банкетна зала', 'Banquet hall', 260],
    ['team', '1552566626-52f8b828add9', 'Our team', 'Зала ресторану', 'Restaurant dining room', 10],
    ['contacts', '1445019980597-93fa8acb246c', 'Contacts', 'Тераса з видом на гори', 'Terrace with a mountain view', 190],
    ['hotel', '1566073771259-6a8506099945', 'Hotel', 'Готель у горах із басейном', 'Mountain hotel with a pool', 210],
    ['hotel2', '1551882547-ff40c63fe5fa', 'Hotel', 'Готель біля басейну на заході сонця', 'Poolside hotel at sunset', 220],
    ['hotel3', '1542314831-068cd1dbfeeb', 'Hotel', 'Вечірній фасад готелю', 'Hotel facade in the evening', 230],
    ['restaurant', '1517248135467-4c7edcad34c4', 'Restaurant', 'Інтер’єр ресторану', 'Restaurant interior', 20],
    ['restaurant2', '1559339352-11d035aa65de', 'Restaurant', 'Тераса ресторану біля води', 'Waterside restaurant terrace', 25],
    ['restaurant3', '1514933651103-005eec06c04b', 'Bar', 'Барна стійка', 'Bar counter', 35],
    ['restaurant4', '1555396273-367ea4eb4db5', 'Restaurant', 'Світла зала ресторану', 'Bright restaurant hall', 40],
    ['spa', '1544161515-4ab6ce6db874', 'VODA CLUB', 'SPA-процедура', 'SPA treatment', 180],
    ['spa2', '1600334089648-b0d9d3028eb2', 'SPA', 'Стоун-терапія', 'Hot stone therapy', 170],
    ['mountain', '1613490493576-7fde63acd811', 'Mountain Residence', 'Вілла з басейном', 'Villa with a pool', 120],
    ['lake', '1501785888041-af3ef285b470', 'Lake Residence', 'Гірське озеро', 'Mountain lake', 160],
    ['g1', '1582719478250-c89cae4dc85b', 'Interior', 'Номер готелю', 'Hotel room', 45],
    ['g2', '1590490360182-c33d57733427', 'Suite', 'Люкс із вітальнею', 'Suite with a living area', 75],
    ['g3', '1578683010236-d716f9a3f461', 'Room', 'Номер із панорамними вікнами', 'Room with panoramic windows', 100],
    ['g4', '1496417263034-38ec4f0b665a', 'Details', 'Деталі інтер’єру', 'Interior details', 210],
    ['f1', '1504674900247-0877df9cc836', 'Food', 'Страви шефа', 'Chef’s dishes', 15],
    ['f2', '1600891964092-4316c288032e', 'Food', 'Стейк', 'Steak', 25],
    ['f3', '1470337458703-46ad1756a187', 'Bar', 'Коктейль', 'Cocktail', 35],
    ['s1', '1540555700478-4be289fbecef', 'SPA', 'SPA-аксесуари', 'SPA accessories', 330],
    ['s2', '1600618528240-fb9fc964b853', 'Yoga', 'Йога на світанку', 'Yoga at sunrise', 30],
    ['p1', '1500648767791-00dcc994a43e', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 300, [50, 35]],
    ['p2', '1494790108377-be9c29b29330', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 320, [50, 35]],
    ['p3', '1507003211169-0a1dd7228f2d', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 280, [50, 30]],
    ['p4', '1580489944761-15a19d654956', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 260, [50, 30]],
    ['p5', '1438761681033-6461ffad8d80', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 240, [50, 30]],
    ['p6', '1534528741775-53994a69daeb', 'Portrait', 'Портрет (приклад)', 'Portrait (example)', 220, [50, 30]],
    ['e1', '1519225421980-715cb0215aed', 'Event', 'Святкова вечеря', 'Festive dinner', 0],
    ['e2', '1531058020387-3be344556be6', 'Event', 'Концерт у залі', 'Concert in the hall', 240],
    ['e3', '1511795409834-ef04bbd61622', 'Event', 'Банкетний стіл', 'Banquet table', 30],
  ]

  const usePhotos = process.env.SEED_PHOTOS !== 'false'
  payload.logger.info(usePhotos ? 'Завантажую демо-фото (Unsplash)…' : 'Генерую картинки-заглушки…')
  const files = new Map<string, { data: Buffer; photo: boolean }>()
  let failed = 0
  for (let i = 0; i < imageList.length; i += 6) {
    await Promise.all(
      imageList.slice(i, i + 6).map(async ([key, id, label, , , hue]) => {
        if (usePhotos) {
          try {
            files.set(key, { data: await download(unsplash(id)), photo: true })
            return
          } catch {
            failed++
          }
        }
        files.set(key, { data: await placeholder(label, hue), photo: false })
      }),
    )
  }
  if (usePhotos && failed) payload.logger.warn(`Не вдалося завантажити ${failed} фото — замість них заглушки.`)

  const images: Record<string, number> = {}
  for (const [key, , , altUk, altEn, , focal] of imageList) {
    const file = files.get(key)!
    const doc = await payload.create({
      collection: 'media',
      data: { alt: altUk, ...(focal ? { focalX: focal[0], focalY: focal[1] } : {}) },
      locale: 'uk',
      file: { data: file.data, mimetype: 'image/jpeg', name: `demo-${key}.jpg`, size: file.data.length },
      overrideAccess: true,
    })
    await payload.update({ collection: 'media', id: doc.id, data: { alt: altEn }, locale: 'en', overrideAccess: true })
    images[key] = doc.id
  }

  payload.logger.info('Контакти компанії…')
  const settings = (l: Lang) => {
    const tr = L(l)
    return {
      phone: '+380 00 000 00 00',
      email: 'info@cartel.demo',
      officeAddress: tr('м. Київ, вул. Прикладна, 1 (приклад)', '1 Example St., Kyiv (example)'),
      officeMapsUrl: 'https://maps.google.com/?q=50.4501,30.5234',
      socials: [
        { network: 'instagram', url: 'https://instagram.com/example' },
        { network: 'facebook', url: 'https://facebook.com/example' },
        { network: 'youtube', url: 'https://youtube.com/@example' },
      ],
      recruiter: { phone: '+380 00 000 00 10', telegram: '@cartel_hr_example', instagram: '@cartel_career_example', viber: '+380 00 000 00 10' },
      footerText: tr(
        'Ресторани, готелі та SPA, куди хочеться повертатися. Текст футера (приклад).',
        'Restaurants, hotels and SPA you want to come back to. Footer text (example).',
      ),
      legal: tr(
        '© 2026 ТОВ «Приклад». ЄДРПОУ 00000000 (приклад). Усі права захищені.',
        '© 2026 Example LLC. Reg. No. 00000000 (example). All rights reserved.',
      ),
      // адреси з .env мають пріоритет: демо-адреси не повинні перекривати справжні
      notifications: { hrEmail: process.env.HR_EMAIL || 'hr@cartel.demo', inquiryEmail: process.env.INQUIRY_EMAIL || 'partners@cartel.demo' },
    }
  }
  const ukSettings = await payload.updateGlobal({ slug: 'site-settings', data: settings('uk') as never, locale: 'uk', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'site-settings',
    data: withIds(settings('en'), ukSettings) as never,
    locale: 'en',
    overrideAccess: true,
  })

  payload.logger.info('Бренди…')
  type BrandSeed = {
    slug: string
    category: 'hotels' | 'restaurants' | 'spa'
    name: [string, string]
    card: [string, string]
    text: [string, string][]
    info: [string, string, string, string][]
    hero: string
    gallery: string[]
    city: [string, string]
    lat: number
    lng: number
    phone: string
    status?: 'published' | 'draft'
  }
  const brandSeeds: BrandSeed[] = [
    {
      slug: 'hotel-hirskyi',
      category: 'hotels',
      name: ['Готель «Гірський»', 'Hirskyi Hotel'],
      card: ['Шале з видом на хребет, панорамний басейн і тиша соснового лісу.', 'Chalets facing the ridge, a panoramic pool and the quiet of a pine forest.'],
      text: [
        ['Готель на схилі гори, де ранок починається з туману над долиною, а вечір — біля каміна. (приклад тексту)', 'A hotel on the mountainside where mornings start with mist over the valley and evenings end by the fireplace. (example text)'],
        ['Номери з панорамними вікнами, ресторан авторської карпатської кухні та підігрівний басейн просто неба.', 'Rooms with panoramic windows, a restaurant of signature Carpathian cuisine and a heated outdoor pool.'],
      ],
      info: [['Номерів', 'Rooms', '42', '42'], ['Заїзд / виїзд', 'Check-in / out', '14:00 / 12:00', '14:00 / 12:00'], ['До підйомника', 'To the ski lift', '300 м', '300 m']],
      hero: 'hotel',
      gallery: ['g1', 'g2', 'g3', 'g4', 's2'],
      city: ['Карпати, вул. Прикладна, 10 (приклад)', '10 Example St., Carpathians (example)'],
      lat: 48.3606,
      lng: 24.4053,
      phone: '+380 00 000 00 01',
    },
    {
      slug: 'hotel-podil-grand',
      category: 'hotels',
      name: ['Готель «Поділ Гранд»', 'Podil Grand Hotel'],
      card: ['Бутик-готель в історичному центрі з терасою на даху.', 'A boutique hotel in the historic centre with a rooftop terrace.'],
      text: [['Камерний готель у старому кварталі: 28 номерів, бібліотека, сніданки на терасі з видом на Дніпро. (приклад тексту)', 'An intimate hotel in the old quarter: 28 rooms, a library and breakfasts on a terrace overlooking the Dnipro. (example text)']],
      info: [['Номерів', 'Rooms', '28', '28'], ['Заїзд / виїзд', 'Check-in / out', '15:00 / 12:00', '15:00 / 12:00']],
      hero: 'hotel2',
      gallery: ['g2', 'g1', 'f1'],
      city: ['м. Київ, вул. Прикладна, 3 (приклад)', '3 Example St., Kyiv (example)'],
      lat: 50.4652,
      lng: 30.517,
      phone: '+380 00 000 00 11',
    },
    {
      slug: 'hotel-lvivska-brama',
      category: 'hotels',
      name: ['Готель «Львівська брама»', 'Lviv Gate Hotel'],
      card: ['Відреставрована кам’яниця XIX століття за два кроки від Ринку.', 'A restored 19th-century townhouse two steps from Market Square.'],
      text: [['Готель у будинку з історією: дубові сходи, високі стелі та сучасний комфорт. (приклад тексту)', 'A hotel in a house with history: oak staircases, high ceilings and modern comfort. (example text)']],
      info: [['Номерів', 'Rooms', '35', '35'], ['Сніданок', 'Breakfast', '07:00–11:00', '07:00–11:00']],
      hero: 'hotel3',
      gallery: ['g3', 'g4'],
      city: ['м. Львів, вул. Прикладна, 8 (приклад)', '8 Example St., Lviv (example)'],
      lat: 49.8419,
      lng: 24.0315,
      phone: '+380 00 000 00 12',
    },
    {
      slug: 'restoran-panorama',
      category: 'restaurants',
      name: ['Ресторан «Панорама»', 'Panorama Restaurant'],
      card: ['Сучасна європейська кухня і вид на місто з 20-го поверху.', 'Modern European cuisine and a city view from the 20th floor.'],
      text: [
        ['Шеф готує з сезонних продуктів локальних фермерів, а сомельє підбирає вина до кожної страви. (приклад тексту)', 'The chef cooks with seasonal produce from local farmers and the sommelier pairs wine with every dish. (example text)'],
        ['Приватна зала на 24 гості для вечерь і презентацій.', 'A private room for 24 guests for dinners and presentations.'],
      ],
      info: [['Кухня', 'Cuisine', 'Європейська', 'European'], ['Години роботи', 'Opening hours', '12:00–23:00', '12:00–23:00'], ['Середній чек', 'Average bill', '₴₴₴', '₴₴₴']],
      hero: 'restaurant',
      gallery: ['f1', 'f2', 'f3', 'restaurant4'],
      city: ['м. Київ, вул. Прикладна, 5 (приклад)', '5 Example St., Kyiv (example)'],
      lat: 50.447,
      lng: 30.522,
      phone: '+380 00 000 00 03',
    },
    {
      slug: 'restoran-bereh',
      category: 'restaurants',
      name: ['Ресторан «Берег»', 'Bereh Restaurant'],
      card: ['Риба й морепродукти на терасі біля води.', 'Fish and seafood on a waterside terrace.'],
      text: [['Літня тераса над водою, свіжий улов щоранку та довгі вечері на заході сонця. (приклад тексту)', 'A summer terrace over the water, a fresh catch every morning and long dinners at sunset. (example text)']],
      info: [['Кухня', 'Cuisine', 'Морепродукти', 'Seafood'], ['Години роботи', 'Opening hours', '11:00–00:00', '11:00–00:00']],
      hero: 'restaurant2',
      gallery: ['f1', 'f3'],
      city: ['м. Одеса, вул. Прикладна, 12 (приклад)', '12 Example St., Odesa (example)'],
      lat: 46.4825,
      lng: 30.7233,
      phone: '+380 00 000 00 13',
    },
    {
      slug: 'bar-nich',
      category: 'restaurants',
      name: ['Бар «Ніч»', 'Nich Bar'],
      card: ['Авторські коктейлі, вінілові вечори і пізня кухня.', 'Signature cocktails, vinyl nights and a late kitchen.'],
      text: [['Коктейльний бар із колекцією локальних настоянок і DJ-сетами щоп’ятниці. (приклад тексту)', 'A cocktail bar with a collection of local infusions and DJ sets every Friday. (example text)']],
      info: [['Години роботи', 'Opening hours', '18:00–03:00', '18:00–03:00']],
      hero: 'restaurant3',
      gallery: ['f3', 'restaurant3'],
      city: ['м. Київ, вул. Прикладна, 21 (приклад)', '21 Example St., Kyiv (example)'],
      lat: 50.4512,
      lng: 30.5105,
      phone: '+380 00 000 00 14',
    },
    {
      slug: 'bistro-sad',
      category: 'restaurants',
      name: ['Бістро «Сад»', 'Sad Bistro'],
      card: ['Сніданки цілий день і власна пекарня.', 'All-day breakfast and an in-house bakery.'],
      text: [['Світле бістро з садом у дворику. (приклад тексту)', 'A bright bistro with a courtyard garden. (example text)']],
      info: [['Години роботи', 'Opening hours', '08:00–22:00', '08:00–22:00']],
      hero: 'restaurant4',
      gallery: ['f1'],
      city: ['м. Львів, вул. Прикладна, 2 (приклад)', '2 Example St., Lviv (example)'],
      lat: 49.8397,
      lng: 24.0297,
      phone: '+380 00 000 00 15',
      status: 'draft', // чернетка — щоб перевірити, що її не видно на сайті
    },
    {
      slug: 'voda-club',
      category: 'spa',
      name: ['VODA CLUB', 'VODA CLUB'],
      card: ['SPA-комплекс: басейни, процедури, програми. Опис для картки (приклад).', 'SPA complex: pools, treatments, programmes. Card description (example).'],
      text: [['Опис VODA CLUB: басейни, процедури, програми (приклад тексту). Реальний текст надасть CARTEL.', 'VODA CLUB description: pools, treatments, programmes (example text). The real text will be provided by CARTEL.']],
      info: [['Години роботи', 'Opening hours', '08:00–22:00', '08:00–22:00'], ['Басейнів', 'Pools', '3 (приклад)', '3 (example)']],
      hero: 'spa',
      gallery: ['s1', 'spa2', 's2'],
      city: ['м. Київ, вул. Прикладна, 7 (приклад)', '7 Example St., Kyiv (example)'],
      lat: 50.43,
      lng: 30.54,
      phone: '+380 00 000 00 04',
    },
    {
      slug: 'spa-tysha',
      category: 'spa',
      name: ['SPA «Тиша»', 'Tysha SPA'],
      card: ['Масажі, стоун-терапія і ранкова йога з видом на гори.', 'Massages, stone therapy and morning yoga with a mountain view.'],
      text: [['Невеликий SPA при готелі «Гірський»: 6 кабінетів, хамам і чанова зона. (приклад тексту)', 'A small SPA at Hirskyi Hotel: 6 treatment rooms, a hammam and a hot tub area. (example text)']],
      info: [['Години роботи', 'Opening hours', '09:00–21:00', '09:00–21:00']],
      hero: 'spa2',
      gallery: ['s2', 's1'],
      city: ['Карпати, вул. Прикладна, 10 (приклад)', '10 Example St., Carpathians (example)'],
      lat: 48.3631,
      lng: 24.4122,
      phone: '+380 00 000 00 16',
    },
  ]
  for (const [i, b] of brandSeeds.entries()) {
    await createBilingual(payload, 'brands', (l) => {
      const tr = L(l)
      const pick = (pair: [string, string]) => tr(pair[0], pair[1])
      return {
        _status: b.status ?? 'published',
        name: pick(b.name),
        slug: b.slug,
        category: b.category,
        order: (i + 1) * 10,
        heroMedia: images[b.hero],
        cardDescription: pick(b.card),
        description: rich(...b.text.map(pick)),
        mainInfo: b.info.map(([lu, le, vu, ve]) => ({ label: tr(lu, le), value: tr(vu, ve) })),
        gallery: b.gallery.map((k) => images[k]),
        address: pick(b.city),
        mapsUrl: `https://maps.google.com/?q=${b.lat},${b.lng}`,
        lat: b.lat,
        lng: b.lng,
        phone: b.phone,
        email: `${b.slug}@cartel.demo`,
        socials: [{ network: 'instagram', url: `https://instagram.com/example_${b.slug.replace(/-/g, '_')}` }],
        websiteUrl: `https://example.com/${b.slug}`,
        bookingUrl: `https://example.com/${b.slug}/booking`,
        ...(b.category === 'restaurants' ? { menuUrl: `https://example.com/${b.slug}/menu` } : {}),
        ...(b.category === 'hotels' ? { receptionPhone: `+380 00 000 00 ${21 + i}` } : {}),
      }
    })
  }

  payload.logger.info('Інвестиційні проєкти…')
  const mountain = await createBilingual(payload, 'investments', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: 'Mountain Residence Premium Villas & SPA',
      media: images.mountain,
      description: tr(
        'Короткий опис інвестиційного проєкту (приклад тексту). Детальна інформація — на офіційному сайті проєкту.',
        'Short description of the investment project (example text). Full details are on the official project website.',
      ),
      buttonText: tr('Сайт проєкту', 'Project website'),
      buttonUrl: 'https://example.com/mountain-residence',
      order: 10,
    }
  })
  await createBilingual(payload, 'investments', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Lake Residence (приклад)', 'Lake Residence (example)'),
      media: images.lake,
      description: tr(
        'Другий проєкт для перевірки списку: резиденції біля гірського озера (приклад тексту).',
        'A second project to test the list: residences by a mountain lake (example text).',
      ),
      buttonText: tr('Дізнатися більше', 'Learn more'),
      buttonUrl: 'https://example.com/lake-residence',
      order: 20,
    }
  })

  payload.logger.info('Вакансії…')
  type VacancySeed = [string, string, string, string, 'active' | 'inactive' | 'archived']
  const vacancySeeds: VacancySeed[] = [
    ['Офіціант', 'Waiter', 'Київ, ресторан «Панорама»', 'Kyiv, Panorama Restaurant', 'active'],
    ['Адміністратор рецепції', 'Front desk administrator', 'Карпати, готель «Гірський»', 'Carpathians, Hirskyi Hotel', 'active'],
    ['Бармен', 'Bartender', 'Київ, бар «Ніч»', 'Kyiv, Nich Bar', 'active'],
    ['SPA-терапевт', 'SPA therapist', 'Київ, VODA CLUB', 'Kyiv, VODA CLUB', 'active'],
    ['Кухар гарячого цеху', 'Line cook', 'Одеса, ресторан «Берег»', 'Odesa, Bereh Restaurant', 'active'],
    ['Су-шеф (неактивна)', 'Sous-chef (inactive)', 'Київ', 'Kyiv', 'inactive'],
    ['Хостес (архів)', 'Hostess (archived)', 'Львів', 'Lviv', 'archived'],
  ]
  const vacancyIDs: number[] = []
  for (const [uk, en, locUk, locEn, status] of vacancySeeds) {
    const doc = await createBilingual(payload, 'vacancies', (l) => {
      const tr = L(l)
      return {
        status,
        title: tr(uk, en),
        location: tr(locUk, locEn),
        description: tr(
          `Шукаємо в команду людину, яка любить гостей і свою справу. Опис вакансії «${uk}» (приклад).`,
          `We are looking for someone who loves guests and their craft. "${en}" vacancy description (example).`,
        ),
        responsibilities: bullets(
          tr('Зустрічати гостей і дбати про їхній комфорт', 'Welcome guests and take care of their comfort'),
          tr('Працювати за стандартами сервісу компанії', 'Follow the company service standards'),
          tr('Взаємодіяти з командою закладу', 'Work closely with the venue team'),
        ),
        requirements: bullets(
          tr('Досвід від 1 року (приклад)', '1+ year of experience (example)'),
          tr('Доброзичливість і уважність до деталей', 'Friendliness and attention to detail'),
          tr('Базова англійська — перевага', 'Basic English is a plus'),
        ),
        conditions: bullets(
          tr('Офіційне працевлаштування', 'Official employment'),
          tr('Харчування та форма', 'Meals and uniform'),
          tr('Навчання і кар’єрне зростання', 'Training and career growth'),
        ),
      }
    })
    vacancyIDs.push(doc.id as number)
  }

  payload.logger.info('Демо-заявки кандидатів і звернення…')
  const applicants: [string, string, number, 'new' | 'viewed' | 'invited' | 'rejected', boolean, string?][] = [
    ['Олена Коваль (приклад)', '+380 00 111 22 01', 0, 'new', true],
    ['Андрій Мельник (приклад)', '+380 00 111 22 02', 1, 'new', true],
    ['Ірина Бондар (приклад)', '+380 00 111 22 03', 2, 'new', false],
    ['Максим Ткаченко (приклад)', '+380 00 111 22 04', 0, 'viewed', true, 'Передзвонити в понеділок'],
    ['Софія Шевчук (приклад)', '+380 00 111 22 05', 3, 'invited', true, 'Співбесіда в четвер о 12:00'],
    ['Денис Кравець (приклад)', '+380 00 111 22 06', 4, 'rejected', false, 'Немає потрібного досвіду'],
  ]
  for (const [name, phone, vacancyIndex, status, withResume, hrNote] of applicants) {
    let resume: number | undefined
    if (withResume) {
      const data = demoPDF(`Demo resume - candidate ${phone.slice(-2)}`)
      const doc = await payload.create({
        collection: 'resumes',
        data: {},
        file: { data, mimetype: 'application/pdf', name: `resume-demo-${phone.slice(-2)}.pdf`, size: data.length },
        overrideAccess: true,
      })
      resume = doc.id as number
    }
    await payload.create({
      collection: 'applications',
      data: { name, phone, vacancy: vacancyIDs[vacancyIndex], resume, consent: true, status, hrNote },
      overrideAccess: true,
      context: { seed: true }, // без листів рекрутеру про демо-заявки
    })
  }

  const inquiries = [
    { direction: 'business', name: 'Марина Литвин (приклад)', company: 'Wine Partners (приклад)', contact: 'marina@example.com', links: 'https://example.com', message: 'Пропонуємо проведення винних вечерь у ваших ресторанах (приклад звернення).', source: '/uk/cooperation', status: 'new' },
    { direction: 'creators', name: 'Travel blogger (приклад)', company: '@travel_example', contact: '+380 00 222 33 01', links: 'https://instagram.com/travel_example', message: 'Хочу зняти огляд готелю для свого блогу (приклад звернення).', source: '/uk/cooperation', status: 'new' },
    { direction: 'general', name: 'Петро Іваненко (приклад)', contact: 'petro@example.com', message: 'Чи можна забронювати банкетну залу на 40 гостей? (приклад звернення)', source: '/uk/contacts', status: 'inProgress', note: 'Передано менеджеру ресторану' },
    { direction: 'business', name: 'Event Agency (приклад)', company: 'Event Agency', contact: 'hello@example.com', message: 'Співпраця щодо корпоративних заходів (приклад звернення).', source: '/en/cooperation', status: 'done', note: 'Відповіли, домовились про зустріч' },
  ]
  for (const data of inquiries) {
    await payload.create({ collection: 'inquiries', data: { consent: true, ...data } as never, overrideAccess: true, context: { seed: true } })
  }

  payload.logger.info('Переадресація (приклад)…')
  await payload.create({
    collection: 'redirects',
    data: { from: '/about-us', to: '/uk/about', permanent: true },
    overrideAccess: true,
  })

  payload.logger.info('Сторінки…')
  const hero = (l: Lang, image: number, uk: string, en: string, extra: Data = {}) => ({
    blockType: 'hero',
    media: image,
    heading: L(l)(uk, en),
    fullHeight: true,
    ...extra,
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Головна', 'Home'),
      slug: 'home',
      seo: {
        title: tr('CARTEL — ресторани, готелі та SPA (приклад)', 'CARTEL — restaurants, hotels and SPA (example)'),
        description: tr('Ресторани, готелі та SPA CARTEL. Опис сайту для Google (приклад).', 'CARTEL restaurants, hotels and SPA. Site description for Google (example).'),
        image: images.home,
      },
      layout: [
        hero(l, images.home, 'Гостинність, до якої хочеться повертатися', 'Hospitality you want to come back to', {
          subheading: tr('Ресторани, готелі та SPA CARTEL — заголовок і підзаголовок головного екрана (приклад).', 'CARTEL restaurants, hotels and SPA — hero heading and subheading (example).'),
          buttonText: tr('Наші бренди', 'Our brands'),
          buttonLink: '/brands',
        }),
        {
          blockType: 'textImage',
          heading: tr('Про CARTEL', 'About CARTEL'),
          text: rich(
            tr('Ми створюємо місця, де гостям добре: від камерних ресторанів до гірських готелів. (приклад тексту)', 'We create places where guests feel good: from intimate restaurants to mountain hotels. (example text)'),
            tr('Реальний текст про компанію надасть CARTEL.', 'The real text about the company will be provided by CARTEL.'),
          ),
          image: images.about,
          imagePosition: 'right',
          buttonText: tr('Про компанію', 'About us'),
          buttonLink: '/about',
        },
        {
          blockType: 'brands',
          heading: tr('Наші бренди', 'Our brands'),
          intro: tr('Ресторани, готелі та SPA в Києві, Львові, Одесі та Карпатах (приклад).', 'Restaurants, hotels and SPA in Kyiv, Lviv, Odesa and the Carpathians (example).'),
          category: 'all',
          limit: 6,
          buttonText: tr('Усі бренди', 'All brands'),
          buttonLink: '/brands',
        },
        { blockType: 'investment', heading: tr('Інвестиційний проєкт', 'Investment project'), projects: [mountain.id] },
        {
          blockType: 'stats',
          heading: tr('CARTEL у цифрах', 'CARTEL in numbers'),
          items: [
            { value: '15+', label: tr('років на ринку (приклад)', 'years in business (example)') },
            { value: '9', label: tr('закладів (приклад)', 'venues (example)') },
            { value: '1 200+', label: tr('працівників (приклад)', 'employees (example)') },
            { value: '4', label: tr('міста (приклад)', 'cities (example)') },
          ],
        },
        {
          blockType: 'cards',
          heading: tr('Принципи роботи', 'Our principles'),
          columns: '3',
          items: [
            { image: images.f1, title: tr('Смак і якість', 'Taste and quality'), text: tr('Сезонні продукти та перевірені постачальники (приклад).', 'Seasonal produce and trusted suppliers (example).') },
            { image: images.g1, title: tr('Увага до деталей', 'Attention to detail'), text: tr('Сервіс, який помічаєш, лише коли його немає (приклад).', 'Service you only notice when it’s missing (example).') },
            { image: images.s2, title: tr('Турбота про людей', 'Care for people'), text: tr('Про гостей і про команду однаково (приклад).', 'For guests and the team alike (example).') },
          ],
        },
        {
          blockType: 'gallery',
          heading: tr('Атмосфера', 'Atmosphere'),
          images: [images.restaurant, images.g2, images.f3, images.hotel, images.s1, images.restaurant2],
        },
        {
          blockType: 'quotes',
          heading: tr('Про нас кажуть', 'What people say'),
          items: [
            { quote: tr('Текст відгуку гостя (приклад). Реальні цитати надасть CARTEL.', 'Guest review text (example). Real quotes will be provided by CARTEL.'), author: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), role: tr('Гість', 'Guest'), photo: images.p2 },
            { quote: tr('Ще один відгук партнера (приклад).', 'Another partner review (example).'), author: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), role: tr('Партнер', 'Partner'), photo: images.p3 },
          ],
        },
        {
          blockType: 'cta',
          heading: tr('Співпраця з CARTEL', 'Cooperate with CARTEL'),
          text: tr('Бренди, події, креатори — розкажіть про вашу ідею (приклад тексту).', 'Brands, events, creators — tell us about your idea (example text).'),
          buttonText: tr('Запропонувати співпрацю', 'Propose cooperation'),
          buttonLink: '/cooperation',
          background: images.e3,
        },
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Про компанію', 'About'),
      slug: 'about',
      layout: [
        hero(l, images.about, 'Про компанію', 'About the company', {
          fullHeight: false,
          subheading: tr('Історія, філософія і люди CARTEL (приклад).', 'CARTEL history, philosophy and people (example).'),
        }),
        {
          blockType: 'textImage',
          heading: tr('Історія та етапи розвитку', 'History and milestones'),
          text: rich(tr('Текст про історію компанії (приклад). Реальну історію надасть CARTEL.', 'Text about the company history (example). The real story will be provided by CARTEL.')),
          image: images.restaurant4,
          imagePosition: 'right',
        },
        {
          blockType: 'textImage',
          heading: tr('Філософія гостинності', 'Hospitality philosophy'),
          text: rich(tr('Текст про філософію (приклад).', 'Text about the philosophy (example).')),
          image: images.g3,
          imagePosition: 'left',
        },
        {
          blockType: 'stats',
          heading: tr('Кілька цифр', 'A few numbers'),
          items: [
            { value: '2011', label: tr('рік заснування (приклад)', 'founded (example)') },
            { value: '250 000+', label: tr('гостей на рік (приклад)', 'guests a year (example)') },
            { value: '30+', label: tr('подій на рік (приклад)', 'events a year (example)') },
          ],
        },
        {
          blockType: 'team',
          heading: tr('Команда', 'Team'),
          intro: tr('Люди, які відповідають за кожну деталь (приклад).', 'The people responsible for every detail (example).'),
          members: [
            { photo: images.p1, name: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), position: tr('Засновник', 'Founder') },
            { photo: images.p2, name: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), position: tr('Операційна директорка', 'COO') },
            { photo: images.p3, name: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), position: tr('Бренд-шеф', 'Brand chef') },
            { photo: images.p4, name: tr('Ім’я Прізвище (приклад)', 'Name Surname (example)'), position: tr('Директорка з маркетингу', 'Marketing director') },
          ],
        },
        {
          blockType: 'cards',
          heading: tr('Нагороди та досягнення', 'Awards and achievements'),
          columns: '3',
          items: [
            { title: tr('Нагорода (приклад)', 'Award (example)'), text: tr('Рік, короткий опис.', 'Year, short description.') },
            { title: tr('Нагорода (приклад)', 'Award (example)'), text: tr('Рік, короткий опис.', 'Year, short description.') },
            { title: tr('Нагорода (приклад)', 'Award (example)'), text: tr('Рік, короткий опис.', 'Year, short description.') },
          ],
        },
        {
          blockType: 'signatureEvents',
          heading: 'Signature Events',
          intro: tr('Знакові події CARTEL (приклад вступного тексту).', 'CARTEL signature events (example intro).'),
          events: [
            {
              title: tr('Виступ Тіни Кароль', 'Tina Karol performance'),
              date: tr('Дата (приклад)', 'Date (example)'),
              description: tr('Короткий підпис до події (приклад).', 'Short event caption (example).'),
              images: [images.e2, images.e1],
            },
            {
              title: tr('Концерт svet', 'svet concert'),
              date: tr('Дата (приклад)', 'Date (example)'),
              description: tr('Короткий підпис до події (приклад).', 'Short event caption (example).'),
              images: [images.e3],
            },
          ],
        },
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Наші бренди', 'Our brands'),
      slug: 'brands',
      layout: [
        hero(l, images.brands, 'Наші бренди', 'Our brands', {
          fullHeight: false,
          subheading: tr('Оберіть ресторан, готель або SPA — або знайдіть найближчий на карті.', 'Choose a restaurant, hotel or SPA — or find the nearest one on the map.'),
        }),
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Інвестиції', 'Investments'),
      slug: 'investments',
      layout: [
        hero(l, images.invest, 'Інвестиції', 'Investments', {
          fullHeight: false,
          subheading: tr('Проєкти CARTEL для інвесторів (приклад).', 'CARTEL projects for investors (example).'),
        }),
        { blockType: 'investment', heading: tr('Інвестиційні проєкти', 'Investment projects') },
        {
          blockType: 'cta',
          heading: tr('Обговорити інвестиції', 'Discuss investments'),
          text: tr('Залиште контакти — ми надішлемо презентацію проєкту (приклад).', 'Leave your contacts and we will send the project deck (example).'),
          buttonText: tr('Контакти', 'Contacts'),
          buttonLink: '/contacts',
        },
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Співпраця', 'Cooperation'),
      slug: 'cooperation',
      layout: [
        hero(l, images.coop, 'Співпраця з CARTEL', 'Cooperation with CARTEL', {
          fullHeight: false,
          subheading: tr('Для брендів, партнерів і креаторів (приклад).', 'For brands, partners and creators (example).'),
        }),
        {
          blockType: 'textImage',
          heading: 'Business Cooperation',
          text: rich(tr('Для компаній, брендів і партнерів: спільні події, колаборації, корпоративні заходи (приклад тексту).', 'For companies, brands and partners: joint events, collaborations, corporate events (example text).')),
          image: images.e1,
          imagePosition: 'right',
        },
        {
          blockType: 'textImage',
          heading: 'Creators & Influencers',
          text: rich(tr('Для блогерів і медійних осіб: огляди, зйомки, спецпроєкти (приклад тексту).', 'For bloggers and media personalities: reviews, shoots, special projects (example text).')),
          image: images.f3,
          imagePosition: 'left',
        },
        {
          blockType: 'contactForm',
          heading: tr('Запропонувати співпрацю', 'Propose cooperation'),
          intro: tr(
            'Розкажіть про вашу пропозицію — ми відповімо найближчим часом (приклад тексту).',
            'Tell us about your proposal — we will reply soon (example text).',
          ),
          defaultDirection: 'business',
          showDirection: true,
        },
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Контакти', 'Contacts'),
      slug: 'contacts',
      layout: [
        hero(l, images.contacts, 'Контакти', 'Contacts', {
          fullHeight: false,
          subheading: tr('Офіс, заклади та форма зворотного зв’язку.', 'Office, venues and a contact form.'),
        }),
        { blockType: 'contacts', showCompany: true, showBrands: true, showRecruiter: false },
        {
          blockType: 'contactForm',
          heading: tr('Напишіть нам', 'Write to us'),
          intro: tr('Відповімо протягом робочого дня (приклад тексту).', 'We will reply within a business day (example text).'),
          defaultDirection: 'general',
          showDirection: true,
        },
      ],
    }
  })

  await createBilingual(payload, 'pages', (l) => {
    const tr = L(l)
    return {
      _status: 'published',
      title: tr('Вакансії', 'Careers'),
      slug: 'vacancies',
      layout: [
        hero(l, images.team, 'Працюй у CARTEL', 'Work at CARTEL', {
          fullHeight: false,
          subheading: tr('Команда, яка створює гостинність (приклад).', 'The team that creates hospitality (example).'),
          buttonText: tr('Відкриті вакансії', 'Open positions'),
          buttonLink: '/vacancies#list',
        }),
        {
          blockType: 'textImage',
          heading: tr('CARTEL як роботодавець', 'CARTEL as an employer'),
          text: rich(tr('Текст про роботу в компанії (приклад).', 'Text about working at the company (example).')),
          image: images.restaurant,
          imagePosition: 'right',
        },
        {
          blockType: 'quotes',
          heading: tr('Історії кар’єрного зростання', 'Career growth stories'),
          items: [
            { quote: tr('Історія працівника (приклад).', 'Employee story (example).'), author: tr('Ім’я (приклад)', 'Name (example)'), role: tr('Посада', 'Position'), photo: images.p5 },
            { quote: tr('Ще одна історія (приклад).', 'Another story (example).'), author: tr('Ім’я (приклад)', 'Name (example)'), role: tr('Посада', 'Position'), photo: images.p6 },
          ],
        },
        {
          blockType: 'cards',
          heading: tr('Корпоративна культура', 'Corporate culture'),
          columns: '3',
          items: [
            { title: tr('Навчання', 'Training'), text: tr('Академія сервісу та стажування в закладах мережі (приклад).', 'Service academy and internships across the venues (example).') },
            { title: tr('Зростання', 'Growth'), text: tr('Від офіціанта до керуючого — прозорі кроки (приклад).', 'From waiter to manager — clear steps (example).') },
            { title: tr('Команда', 'Team'), text: tr('Спільні події та підтримка (приклад).', 'Team events and support (example).') },
          ],
        },
      ],
    }
  })

  payload.logger.info('Створюю користувачів…')
  const users = [
    { email: 'admin@cartel.demo', name: 'Адміністратор', role: 'admin', env: 'SEED_ADMIN_PASSWORD' },
    { email: 'marketing@cartel.demo', name: 'Маркетолог', role: 'marketing', env: 'SEED_MARKETING_PASSWORD' },
    { email: 'hr@cartel.demo', name: 'HR-менеджер', role: 'hr', env: 'SEED_HR_PASSWORD' },
  ] as const
  // стандартні ролі (Адміністратор, Маркетинг, HR) створюються автоматично під час запуску Payload
  await ensureDefaultRoles(payload)
  const roleDocs = await payload.find({ collection: 'roles', limit: 100, depth: 0, overrideAccess: true })
  const roleIDs = Object.fromEntries(roleDocs.docs.filter((r) => r.key).map((r) => [r.key as string, r.id]))
  const credentials: { email: string; password: string; generated: boolean }[] = []
  for (const u of users) {
    const pass = password(u.env)
    await payload.create({
      collection: 'users',
      data: { email: u.email, name: u.name, role: roleIDs[u.role], password: pass } as never,
      overrideAccess: true,
    })
    credentials.push({ email: u.email, password: pass, generated: !process.env[u.env] })
  }

  payload.logger.info('Готово ✔')
  console.log('\n================ Доступи до адмінки (/admin) ================')
  for (const c of credentials) {
    console.log(`${c.email.padEnd(24)} ${c.generated ? c.password : '(пароль з .env)'}`)
  }
  if (credentials.some((c) => c.generated)) {
    console.log('Згенеровані паролі показуються лише один раз — збережіть їх. Змінити пароль можна в адмінці.')
  }
  console.log('==============================================================\n')
}

// payload run завершує процес одразу після імпорту модуля, тому чекаємо через top-level await
try {
  await seed()
  process.exit(0)
} catch (err) {
  console.error(err)
  process.exit(1)
}
