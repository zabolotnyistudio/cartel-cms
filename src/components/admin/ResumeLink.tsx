'use client'

import { useFormFields, useTranslation } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

type ResumeDoc = { id: number | string; filename?: string; url?: string; filesize?: number; mimeType?: string }

const formatSize = (bytes?: number) =>
  !bytes ? '' : bytes < 1024 * 1024 ? `(${Math.max(1, Math.round(bytes / 1024))} KB)` : `(${(bytes / 1024 / 1024).toFixed(1)} MB)`

/** Кнопка «Відкрити резюме» у картці заявки. Файл відкривається лише для авторизованих HR/адмінів. */
export const ResumeLink: React.FC = () => {
  const { i18n } = useTranslation()
  const uk = i18n.language !== 'en'
  const value = useFormFields(([fields]) => fields?.resume?.value) as ResumeDoc | number | string | null | undefined
  const [result, setResult] = useState<{ id: unknown; doc?: ResumeDoc; error?: boolean } | null>(null)

  const id = value && typeof value === 'object' ? value.id : value
  const inline = value && typeof value === 'object' && value.url ? value : null

  useEffect(() => {
    if (!id || inline) return
    let cancelled = false
    fetch(`/api/resumes/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((doc: ResumeDoc) => !cancelled && setResult({ id, doc }))
      .catch(() => !cancelled && setResult({ id, error: true }))
    return () => {
      cancelled = true
    }
  }, [id, inline])

  const doc = inline ?? (result && result.id === id ? result.doc : undefined)
  const error = Boolean(result && result.id === id && result.error)

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <div className="field-label" style={{ marginBottom: 6 }}>
        {uk ? 'Файл резюме' : 'Resume file'}
      </div>
      {!id && <div style={{ opacity: 0.7 }}>{uk ? 'Кандидат не додав резюме.' : 'No resume attached.'}</div>}
      {id && error && <div style={{ color: 'var(--theme-error-500)' }}>{uk ? 'Не вдалося завантажити дані файлу.' : 'Could not load the file.'}</div>}
      {doc?.url && (
        <a
          className="btn btn--style-secondary btn--size-small"
          href={doc.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{ margin: 0 }}
        >
          {uk ? 'Відкрити резюме' : 'Open resume'}: {doc.filename} {formatSize(doc.filesize)}
        </a>
      )}
    </div>
  )
}
