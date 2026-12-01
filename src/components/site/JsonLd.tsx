import React from 'react'

/** Структуровані дані schema.org для Google (розширені результати пошуку, Google Jobs). */
export const JsonLd: React.FC<{ data: unknown }> = ({ data }) => {
  if (!data) return null
  return (
    <script
      type="application/ld+json"
      // «<» екрануємо, щоб текст із CMS не міг закрити тег <script>
      dangerouslySetInnerHTML={{
        // у виводі — шість символів \u003c, які JSON-парсер перетворює назад на «<»
        __html: JSON.stringify(data)
          .replace(/</g, '\\u003c')
          .replace(/>/g, '\\u003e')
          .replace(/&/g, '\\u0026')
          .replace(/\u2028/g, '\\u2028')
          .replace(/\u2029/g, '\\u2029'),
      }}
    />
  )
}
