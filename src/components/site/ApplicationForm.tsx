'use client'

import React, { useRef, useState, useTransition } from 'react'

import { submitApplication, type ApplicationFormState } from '../../app/(frontend)/[locale]/vacancies/actions'
import { t } from '../../lib/i18n'

type Props = {
  locale: string
  vacancies: { id: number; title: string }[]
  defaultVacancy?: string
  /** максимальний розмір резюме, МБ (сервер перевіряє те саме значення) */
  maxMB?: number
}

const EXTENSIONS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']

export const ApplicationForm: React.FC<Props> = ({ locale, vacancies, defaultVacancy, maxMB = 8 }) => {
  const d = t(locale).form
  const [state, setState] = useState<ApplicationFormState>({ status: 'idle' })
  const [pending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)
  const err = state.errors || {}

  // Відправляємо вручну, а не через <form action>: так поля не очищаються при помилці,
  // а будь-яка помилка мережі/сервера показується повідомленням, а не «падінням» сторінки.
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)

    // Файл перевіряємо ще в браузері: великий файл навіть не відправляємо на сервер
    const file = data.get('resume')
    if (file instanceof File && file.size > 0) {
      const ext = (file.name.split('.').pop() || '').toLowerCase()
      const fileError = file.size > maxMB * 1024 * 1024 ? d.errors.fileSize.replace('{max}', String(maxMB)) : !EXTENSIONS.includes(ext) ? d.errors.fileType : null
      if (fileError) {
        setState({ status: 'error', message: d.error, errors: { resume: fileError } })
        return
      }
    }

    startTransition(async () => {
      try {
        const result = await submitApplication(state, data)
        setState(result)
        if (result.status === 'success') formRef.current?.reset()
      } catch {
        setState({ status: 'error', message: d.errors.server })
      }
    })
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="form" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {/* Поле-пастка для ботів: приховане від людей */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className="field">
        <span>{d.name} *</span>
        <input name="name" type="text" required autoComplete="name" maxLength={120} aria-invalid={!!err.name} />
        {err.name && <small className="field__error">{err.name}</small>}
      </label>

      <label className="field">
        <span>{d.phone} *</span>
        <input name="phone" type="tel" required autoComplete="tel" placeholder="+380" maxLength={40} aria-invalid={!!err.phone} />
        {err.phone && <small className="field__error">{err.phone}</small>}
      </label>

      <label className="field">
        <span>{d.vacancy} *</span>
        <select name="vacancy" required={vacancies.length > 0} defaultValue={defaultVacancy || ''} key={defaultVacancy} aria-invalid={!!err.vacancy}>
          {vacancies.length > 0 ? (
            <option value="" disabled>
              {d.chooseVacancy}
            </option>
          ) : (
            <option value="">{d.generalApplication}</option>
          )}
          {vacancies.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
        {err.vacancy && <small className="field__error">{err.vacancy}</small>}
      </label>

      <label className="field">
        <span>{d.resume}</span>
        <input name="resume" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" aria-invalid={!!err.resume} />
        <small className="muted">{d.resumeHint.replace('{max}', String(maxMB))}</small>
        {err.resume && <small className="field__error">{err.resume}</small>}
      </label>

      <label className="checkbox">
        <input name="consent" type="checkbox" required aria-invalid={!!err.consent} />
        <span>{d.consent} *</span>
      </label>
      {err.consent && <small className="field__error">{err.consent}</small>}

      <button className="btn btn--dark" type="submit" disabled={pending}>
        {pending ? d.sending : d.submit}
      </button>

      {state.status !== 'idle' && state.message && (
        <p role="status" aria-live="polite" className={`form__message form__message--${state.status}`} data-testid="form-message">
          {state.message}
        </p>
      )}
    </form>
  )
}
