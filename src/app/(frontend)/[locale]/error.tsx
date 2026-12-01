'use client'

import React, { useEffect } from 'react'

/** Якщо щось пішло не так — показуємо зрозуміле повідомлення замість порожньої сторінки */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <section className="section container center not-found">
      <h1>Щось пішло не так</h1>
      <p className="lead">Спробуйте оновити сторінку. · Something went wrong, please try again.</p>
      <button className="btn btn--dark" type="button" onClick={reset}>
        Спробувати ще раз · Try again
      </button>
    </section>
  )
}
