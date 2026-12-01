import L from 'leaflet'
import '../lib/leafletFix'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { BANNERS } from '../lib/banners'

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const pilotIcon = L.divIcon({ className: '', iconSize: null, iconAnchor: [8, 8], html: '<div class="pin"><div class="pin-dot accent" style="width:16px;height:16px;border-radius:5px"></div></div>' })

function Fit({ stores, regionKey }) {
  const map = useMap()
  useEffect(() => {
    if (!stores.length) return
    map.fitBounds(L.latLngBounds(stores.map((s) => [s.lat, s.lng])), { padding: [24, 24], maxZoom: 9, animate: false })
    return () => { try { map.stop() } catch { /* map already gone */ } }
  }, [map, regionKey]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Every real Empire store in one region as small banner-coloured dots (drawn on a canvas), pilots as larger pins. */
export default function RegionMap({ stores, pilots = [], regionKey, className = 'h-[420px]' }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer center={[46, -75]} zoom={4} scrollWheelZoom={false} preferCanvas className="absolute inset-0" attributionControl>
        <TileLayer url={OSM_URL} attribution={OSM_ATTR} className="osm-tiles" maxZoom={19} />
        {stores.map((s) => (
          <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={5}
            pathOptions={{ color: '#fff', weight: 1, fillColor: BANNERS[s.banner]?.color || '#555', fillOpacity: 0.9 }}>
            <Tooltip direction="top" offset={[0, -4]}>{s.label || s.name}{s.city ? `, ${s.city}` : ''}</Tooltip>
          </CircleMarker>
        ))}
        {pilots.map((p) => (
          <Marker key={`p${p.id}`} position={[p.lat, p.lng]} icon={pilotIcon} title={p.name} />
        ))}
        <Fit stores={stores} regionKey={regionKey} />
      </MapContainer>
    </div>
  )
}
