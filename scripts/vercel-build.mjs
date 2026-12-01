// Збирання на Vercel (vercel.json → buildCommand).
// 1. Оновлює карту компонентів адмінки (потрібна для завантаження файлів у Vercel Blob).
// 2. Застосовує міграції бази.
// 3. SEED_ON_BUILD=true — заповнює порожню базу демо-даними (якщо користувачі вже є, сид нічого не робить).
// 4. Збирає Next.js.
import { execSync } from 'child_process'

const run = (cmd, env = {}) => {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '--no-deprecation', ...env } })
}

const db = process.env.DATABASE_URL || ''
if (!db || db.startsWith('file:')) {
  console.error('DATABASE_URL не задано: підключіть базу PostgreSQL (Vercel → Storage → Neon) до проєкту.')
  process.exit(1)
}
if (!process.env.PAYLOAD_SECRET) {
  console.error('PAYLOAD_SECRET не задано: додайте його в Vercel → Settings → Environment Variables.')
  process.exit(1)
}
if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.warn('УВАГА: BLOB_READ_WRITE_TOKEN не задано — завантажені фото й резюме не зберігатимуться. Підключіть Vercel Blob (Storage → Blob).')
}

run('npx payload generate:importmap')
// NODE_ENV=production: схема бази створюється міграціями, а не «на льоту», як у режимі розробки
run('npx payload migrate', { NODE_ENV: 'production' })
if (process.env.SEED_ON_BUILD === 'true') run('npx payload run src/seed.ts', { NODE_ENV: 'production' })
run('npx next build', { NODE_OPTIONS: '--no-deprecation --max-old-space-size=6000' })
