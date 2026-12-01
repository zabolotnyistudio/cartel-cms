import fs from 'fs'
import path from 'path'
import type { PayloadRequest } from 'payload'

/**
 * Якщо файлу немає на диску, віддаємо 404 замість стандартної 500 від Payload
 * (наприклад, для старих посилань на видалені фото). Доступ уже перевірено до цього кроку.
 * При підключенні S3/R2 (disableLocalStorage) обробник нічого не робить.
 */
export const notFoundIfMissing = (
  req: PayloadRequest,
  { params }: { params: { collection: string; filename: string } },
): Response | void => {
  const upload = req.payload.collections[params.collection as 'media']?.config.upload
  if (!upload || upload.disableLocalStorage || !upload.staticDir) return
  const dir = path.resolve(upload.staticDir)
  const filePath = path.resolve(dir, params.filename)
  if (!filePath.startsWith(dir + path.sep)) return // некоректне ім'я — нехай обробить Payload (400)
  if (!fs.existsSync(filePath)) {
    return Response.json({ errors: [{ message: 'Not Found' }] }, { status: 404 })
  }
}
