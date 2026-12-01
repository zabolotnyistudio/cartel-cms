'use client'

import { RefreshRouteOnSave } from '@payloadcms/live-preview-react'
import { useRouter } from 'next/navigation'
import React, { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** Оновлює сторінку в live preview щойно редактор зберігає документ в адмінці */
export const LivePreviewListener: React.FC = () => {
  const router = useRouter()
  // Адмінка і сайт на одному домені, тому джерело повідомлень — поточний origin
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => '')
  if (!origin) return null
  return <RefreshRouteOnSave refresh={() => router.refresh()} serverURL={origin} />
}
