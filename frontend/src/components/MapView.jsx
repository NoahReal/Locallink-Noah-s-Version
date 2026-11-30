import L from 'leaflet'
import '../lib/leafletFix'
import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'

// OpenStreetMap standard tiles (tile usage policy: attribution required, light use only;
// fine for a demo, swap to a hosted tile provider for a real pilot). Dark mode re-tints via CSS.
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function pinIcon({ n, label, tone = '', showLabel = true }) {
  return L.divIcon({
    className: '',
    iconSize: null,
    iconAnchor: [15, 15],
    html: `<div class="pin"><div class="pin-dot ${tone}">${esc(n ?? '')}</div>${showLabel && label ? `<div class="pin-label">${esc(label)}</div>` : ''}</div>`,
  })
}

function FitBounds({ points, padding = 40, maxZoom = 13 }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    if (points.length === 1) map.setView(points[0], maxZoom, { animate: false })
    else map.fitBounds(L.latLngBounds(points), { padding: [padding, padding], maxZoom, animate: false })
    return () => { try { map.stop() } catch { /* map already gone */ } }
  }, [map, JSON.stringify(points), padding, maxZoom]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/**
 * markers: [{ id, lat, lng, n, label, tone: ''|'accent'|'muted', tooltip, onClick }]
 */
export default function MapView({
  markers = [], center = [44.6488, -63.5752], zoom = 7, className = 'h-80', fit = true,
  showLabels = true, maxZoom = 13, interactive = true, children,
}) {
  const points = markers.map((m) => [m.lat, m.lng])
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer
        center={center} zoom={zoom} scrollWheelZoom={false} className="absolute inset-0"
        zoomControl={interactive} dragging={interactive} doubleClickZoom={interactive} attributionControl
      >
        <TileLayer url={OSM_URL} attribution={OSM_ATTR} className="osm-tiles" maxZoom={19} />
        {markers.map((m) => (
          <Marker
            key={m.id} position={[m.lat, m.lng]}
            icon={pinIcon({ n: m.n, label: m.label, tone: m.tone, showLabel: showLabels })}
            eventHandlers={m.onClick ? { click: m.onClick } : undefined}
            keyboard
            title={m.tooltip || m.label}
          >
            {m.tooltip && !showLabels && <Tooltip direction="top" offset={[0, -14]}>{m.tooltip}</Tooltip>}
          </Marker>
        ))}
        {fit && <FitBounds points={points} maxZoom={maxZoom} />}
      </MapContainer>
      {children}
    </div>
  )
}
