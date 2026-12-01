import Link from 'next/link'
import React from 'react'

export default function NotFound() {
  return (
    <section className="section container center not-found">
      <h1>404</h1>
      <p className="lead">Сторінку не знайдено · Page not found</p>
      <Link className="btn btn--dark" href="/uk">
        На головну · Home
      </Link>
    </section>
  )
}
