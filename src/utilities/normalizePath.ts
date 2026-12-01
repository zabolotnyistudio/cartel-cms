/** «https://cartel.ua/Old-Page/?a=1» або «old-page/» → «/old-page» */
export const normalizePath = (value: string): string => {
  let v = value.trim()
  try {
    if (/^https?:\/\//i.test(v)) v = new URL(v).pathname
  } catch {}
  v = v.split('#')[0].split('?')[0]
  if (!v.startsWith('/')) v = `/${v}`
  try {
    v = decodeURI(v)
  } catch {}
  if (v.length > 1) v = v.replace(/\/+$/, '')
  return v.toLowerCase()
}
