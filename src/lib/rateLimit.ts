import { headers } from 'next/headers'

/**
 * Додатковий захист форм від масових відправок (основний — поле-пастка).
 * Не більше 20 відправок з однієї IP за 10 хвилин на кожну форму — із запасом,
 * бо з одного офісу можуть писати кілька людей. За nginx IP береться з X-Forwarded-For.
 */
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 20
const buckets = new Map<string, number[]>()

export const isRateLimited = async (formName: string): Promise<boolean> => {
  const h = await headers()
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'local'
  const key = `${formName}:${ip}`
  const now = Date.now()
  const recent = (buckets.get(key) || []).filter((time) => now - time < WINDOW_MS)
  recent.push(now)
  buckets.set(key, recent)
  if (buckets.size > 5000) buckets.clear()
  return recent.length > MAX_PER_WINDOW
}
