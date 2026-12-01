import React from 'react'

/** Логотип на сторінці входу в адмінку */
export const Logo: React.FC = () => (
  <div style={{ textAlign: 'center' }}>
    <div style={{ fontFamily: 'Georgia, serif', fontSize: 40, letterSpacing: '0.3em', lineHeight: 1 }}>CARTEL</div>
    <div style={{ marginTop: 10, fontSize: 13, letterSpacing: '0.12em', opacity: 0.6, textTransform: 'uppercase' }}>
      Керування сайтом
    </div>
  </div>
)

/** Маленька іконка у верхньому куті адмінки */
export const Icon: React.FC = () => (
  <span
    aria-label="CARTEL"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 18,
      height: 18,
      minWidth: 18,
      borderRadius: 4,
      background: 'var(--theme-text)',
      color: 'var(--theme-bg)',
      fontFamily: 'Georgia, serif',
      fontSize: 12,
      lineHeight: 1,
    }}
  >
    C
  </span>
)
