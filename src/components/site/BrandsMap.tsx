'use client'

import 'leaflet/dist/leaflet.css'
import React, { useEffect, useRef } from 'react'

import { mapColors } from '../../lib/mapColors'

export type MapPoint = { id: number | string; name: string; lat: number; lng: number; href: string; category: string }

/** Інтерактивна карта закладів (OpenStreetMap + Leaflet). */
export const BrandsMap: React.FC<{ points: MapPoint[]; label?: string }> = ({ points, label = 'Map' }) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current || !points.length) return
    let map: import('leaflet').Map | undefined
    let cancelled = false
    import('leaflet').then((L) => {
      if (cancelled || !ref.current) return
      map = L.map(ref.current, { scrollWheelZoom: false })
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 18,
      }).addTo(map)
      const markers = points.map((p) => {
        const a = document.createElement('a')
        a.href = p.href
        a.textContent = p.name
        return L.circleMarker([p.lat, p.lng], {
          radius: 10,
          color: '#fff',
          weight: 3,
          fillColor: mapColors[p.category] || '#14120f',
          fillOpacity: 1,
        })
          .bindPopup(a)
          .addTo(map!)
      })
      const group = L.featureGroup(markers)
      map.fitBounds(group.getBounds().pad(0.3), { maxZoom: 13 })
    })
    return () => {
      cancelled = true
      map?.remove()
    }
  }, [points])

  if (!points.length) return null
  return <div ref={ref} className="map" role="region" aria-label={label} />
}
