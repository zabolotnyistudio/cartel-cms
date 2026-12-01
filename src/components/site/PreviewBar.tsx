import React from 'react'

import { t } from '../../lib/i18n'
import type { SiteContext } from '../../lib/payload'
import { LivePreviewListener } from './LivePreviewListener'

/** Плашка «режим превью» + автооновлення сторінки при збереженні в адмінці */
export const PreviewBar: React.FC<{ ctx: SiteContext }> = ({ ctx }) => {
  if (!ctx.draft) return null
  return (
    <>
      <div className="preview-bar">{t(ctx.locale).preview}</div>
      <LivePreviewListener />
    </>
  )
}
