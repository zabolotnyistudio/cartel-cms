'use client'

import { usePathname } from 'next/navigation'
import React, { useRef, useState, useTransition } from 'react'

import { submitInquiry, type InquiryFormState } from '../../lib/actions/inquiry'
import { t } from '../../lib/i18n'

type Props = {
  locale: string
  defaultDirection?: string | null
  showDirection?: boolean | null
}

/** Форма звернення для сторінок «Співпраця» і «Контакти» */
export const InquiryForm: React.FC<Props> = ({ locale, defaultDirection, showDirection }) => {
  const d = t(locale).inquiry
  const pathname = usePathname()
  const [state, setState] = useState<InquiryFormState>({ status: 'idle' })
  const [pending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)
  const err = state.errors || {}
  const direction = defaultDirection || 'general'

  // Відправка вручну: поля не очищаються при помилці, а збій мережі показується повідомленням
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(async () => {
      try {
        const result = await submitInquiry(state, data)
        setState(result)
        if (result.status === 'success') formRef.current?.reset()
      } catch {
        setState({ status: 'error', message: d.errors.server })
      }
    })
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="form" noValidate data-testid="inquiry-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="source" value={pathname || ''} />
      {/* Поле-пастка для ботів: приховане від людей */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {showDirection !== false ? (
        <label className="field">
          <span>{d.direction} *</span>
          <select name="direction" defaultValue={direction} aria-invalid={!!err.direction}>
            {(['business', 'creators', 'general'] as const).map((key) => (
              <option key={key} value={key}>
                {d.directions[key]}
              </option>
            ))}
          </select>
          {err.direction && <small className="field__error">{err.direction}</small>}
        </label>
      ) : (
        <input type="hidden" name="direction" value={direction} />
      )}

      <div className="form__row">
        <label className="field">
          <span>{d.name} *</span>
          <input name="name" type="text" autoComplete="name" maxLength={120} aria-invalid={!!err.name} />
          {err.name && <small className="field__error">{err.name}</small>}
        </label>
        <label className="field">
          <span>{d.company}</span>
          <input name="company" type="text" autoComplete="organization" maxLength={200} />
        </label>
      </div>

      <div className="form__row">
        <label className="field">
          <span>{d.contact} *</span>
          <input name="contact" type="text" autoComplete="email" maxLength={200} aria-invalid={!!err.contact} />
          {err.contact && <small className="field__error">{err.contact}</small>}
        </label>
        <label className="field">
          <span>{d.links}</span>
          <input name="links" type="text" maxLength={500} placeholder="https://" />
        </label>
      </div>

      <label className="field">
        <span>{d.message} *</span>
        <textarea name="message" rows={5} maxLength={5000} aria-invalid={!!err.message} />
        {err.message && <small className="field__error">{err.message}</small>}
      </label>

      <label className="checkbox">
        <input name="consent" type="checkbox" aria-invalid={!!err.consent} />
        <span>{d.consent} *</span>
      </label>
      {err.consent && <small className="field__error">{err.consent}</small>}

      <button className="btn btn--dark" type="submit" disabled={pending}>
        {pending ? d.sending : d.submit}
      </button>

      {state.status !== 'idle' && state.message && (
        <p role="status" aria-live="polite" className={`form__message form__message--${state.status}`} data-testid="inquiry-message">
          {state.message}
        </p>
      )}
    </form>
  )
}
