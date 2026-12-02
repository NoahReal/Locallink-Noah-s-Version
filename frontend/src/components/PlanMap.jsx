import L from 'leaflet'
import '../lib/leafletFix'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { t } from '../lib/i18n'

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

function Fit({ stores }) {
  const map = useMap()
  useEffect(() => {
    if (stores.length) map.fitBounds(L.latLngBounds(stores.map((s) => [s.lat, s.lng])), { padding: [20, 20], animate: false })
    return () => { try { map.stop() } catch { /* map already gone */ } }
  }, [map, stores.length]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Head office: every store with enough households to show, a circle sized by this week's plans (pilots in accent). */
export default function PlanMap({ stores, className = 'h-80' }) {
  const max = Math.max(1, ...stores.map((s) => s.plans_this_week || 0))
  const sorted = [...stores].sort((a, b) => (b.plans_this_week || 0) - (a.plans_this_week || 0)) // big circles underneath
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer center={[50, -85]} zoom={3} scrollWheelZoom={false} preferCanvas className="absolute inset-0" attributionControl>
        <TileLayer url={OSM_URL} attribution={OSM_ATTR} className="osm-tiles" maxZoom={19} />
        {sorted.map((s) => (
          <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={3 + 13 * Math.sqrt((s.plans_this_week || 0) / max)}
            pathOptions={{ color: '#fff', weight: 1, fillColor: s.pilot ? '#c8432a' : '#2f7a5a', fillOpacity: 0.75 }}>
            <Tooltip direction="top">{s.name}, {s.city}: {t('{n} households, {p} plans this week', { n: s.households, p: s.plans_this_week })}</Tooltip>
          </CircleMarker>
        ))}
        <Fit stores={stores} />
      </MapContainer>
    </div>
  )
}
