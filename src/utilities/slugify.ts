/**
 * Транслітерація українських (і російських) літер за спрощеною офіційною
 * системою (Постанова КМУ №55, 2010) + перетворення на URL-slug.
 * «Про компанію» → «pro-kompaniiu», «Готель Карпати» → «hotel-karpaty».
 */
const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z',
  и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'shch', ь: '', ю: 'iu', я: 'ia', "'": '', '’': '', 'ʼ': '',
  // російські літери
  ё: 'e', ы: 'y', э: 'e', ъ: '',
}

// На початку слова: Є→Ye, Ї→Yi, Й→Y, Ю→Yu, Я→Ya
const START: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' }

export const transliterate = (input: string): string => {
  const lower = input.toLowerCase()
  let out = ''
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i]
    const prev = i > 0 ? lower[i - 1] : ' '
    const atWordStart = !/[a-zа-яіїєґё0-9'’ʼ]/i.test(prev)
    // «зг» передається як «zgh», щоб не плутати з «ж»
    if (ch === 'г' && prev === 'з') {
      out += 'gh'
      continue
    }
    if (atWordStart && START[ch]) out += START[ch]
    else if (ch in MAP) out += MAP[ch]
    else out += ch
  }
  return out
}

export const slugify = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value.trim()) return undefined
  return transliterate(value)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, '-and-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}
