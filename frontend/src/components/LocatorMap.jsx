import L from 'leaflet'
import '../lib/leafletFix'
import Supercluster from 'supercluster'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { BANNERS, BANNER_ORDER } from '../lib/banners'

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

/** Cluster bubble: size grows with the count, and the ring shows the banner mix inside it. */
function clusterIcon(count, mix) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0) || 1
  let at = 0
  const stops = BANNER_ORDER.filter((b) => mix[b]).map((b) => {
    const from = at
    at += (mix[b] / total) * 360
    return `${BANNERS[b].color} ${from.toFixed(1)}deg ${at.toFixed(1)}deg`
  })
  const size = Math.round(30 + Math.min(34, Math.sqrt(count) * 3.2))
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="lc" style="width:${size}px;height:${size}px;background:conic-gradient(${stops.join(',')})"><span>${count}</span></div>`,
  })
}

function storeIcon(s, { hot, selected, showLabel }) {
  const b = BANNERS[s.banner]
  return L.divIcon({
    className: '',
    iconSize: null,
    iconAnchor: [9, 9],
    html: `<div class="lp${hot ? ' hot' : ''}${selected ? ' sel' : ''}" style="--c:${b.color}"><i></i>${showLabel || selected ? `<b>${esc(s.name)}</b>` : ''}</div>`,
  })
}

function pilotIcon(p, { selected, showLabel }) {
  return L.divIcon({
    className: '',
    iconSize: null,
    iconAnchor: [13, 13],
    html: `<div class="lpp${selected ? ' sel' : ''}"><i></i><span>FT</span>${showLabel || selected ? `<b>${esc(p.name.replace(' (Demo)', ''))}</b>` : ''}</div>`,
  })
}

const userIcon = L.divIcon({ className: '', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="lu"></div>' })

/** Moves the camera when `target` changes: { center, zoom } or { bounds }. */
function Camera({ target }) {
  const map = useMap()
  useEffect(() => {
    if (!target) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (target.bounds) {
      const b = L.latLngBounds(target.bounds)
      if (reduce) map.fitBounds(b, { padding: [40, 40], maxZoom: target.maxZoom || 13 })
      else map.flyToBounds(b, { padding: [40, 40], maxZoom: target.maxZoom || 13, duration: 1.1 })
    } else if (target.center) {
      if (reduce) map.setView(target.center, target.zoom || 13)
      else map.flyTo(target.center, target.zoom || 13, { duration: 1.1 })
    }
    return () => { try { map.stop() } catch { /* map already gone */ } }
  }, [map, target])
  return null
}

function Layers({ stores, pilots, selected, hovered, onSelect, onView, userLoc }) {
  const map = useMap()
  const [view, setView] = useState(() => ({ zoom: map.getZoom(), bounds: map.getBounds() }))
  const report = () => {
    const v = { zoom: map.getZoom(), bounds: map.getBounds() }
    setView(v)
    onView?.(v)
  }
  useMapEvents({ moveend: report, zoomend: report })
  useEffect(() => { report() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const index = useMemo(() => {
    const sc = new Supercluster({
      radius: 58, maxZoom: 13,
      map: (p) => ({ mix: { [p.banner]: 1 } }),
      reduce: (acc, p) => { for (const [k, v] of Object.entries(p.mix)) acc.mix[k] = (acc.mix[k] || 0) + v },
    })
    sc.load(stores.map((s) => ({ type: 'Feature', properties: { id: s.id, banner: s.banner }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })))
    return sc
  }, [stores])

  const byId = useMemo(() => Object.fromEntries(stores.map((s) => [s.id, s])), [stores])
  const b = view.bounds
  const items = index.getClusters([b.getWest() - 1, b.getSouth() - 1, b.getEast() + 1, b.getNorth() + 1], Math.round(view.zoom))
  const labels = view.zoom >= 15

  return (
    <>
      {items.map((f) => {
        const [lng, lat] = f.geometry.coordinates
        if (f.properties.cluster) {
          const id = f.properties.cluster_id
          return (
            <Marker key={`c${id}`} position={[lat, lng]} icon={clusterIcon(f.properties.point_count, f.properties.mix)}
              eventHandlers={{ click: () => map.flyTo([lat, lng], Math.min(index.getClusterExpansionZoom(id), 15), { duration: 0.7 }) }}
              title={`${f.properties.point_count} stores`} keyboard />
          )
        }
        const s = byId[f.properties.id]
        return (
          <Marker key={`s${s.id}`} position={[lat, lng]} keyboard title={s.name} zIndexOffset={s.id === selected ? 900 : s.id === hovered ? 800 : 0}
            icon={storeIcon(s, { hot: s.id === hovered, selected: s.id === selected, showLabel: labels })}
            eventHandlers={{ click: () => onSelect(s) }}>
            {!labels && <Tooltip direction="top" offset={[0, -8]}>{s.name}</Tooltip>}
          </Marker>
        )
      })}
      {pilots.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lng]} keyboard title={`${p.name} (pilot store)`} zIndexOffset={1000}
          icon={pilotIcon(p, { selected: p.id === selected, showLabel: labels })}
          eventHandlers={{ click: () => onSelect(p) }}>
          {!labels && <Tooltip direction="top" offset={[0, -12]}>{p.name.replace(' (Demo)', '')}: Family Table pilot</Tooltip>}
        </Marker>
      ))}
      {userLoc && <>
        <Circle center={userLoc.center} radius={Math.max(userLoc.accuracy || 0, 300)} pathOptions={{ color: '#2f5d8a', weight: 1, fillOpacity: 0.08 }} />
        <Marker position={userLoc.center} icon={userIcon} zIndexOffset={1200} title="You are here" />
      </>}
    </>
  )
}

/**
 * The Empire store locator map.
 * stores: [{ id, banner, name, lat, lng, ... }] (clustered); pilots: pilot stores with ids like "p12" (never clustered).
 */
export default function LocatorMap({ stores, pilots = [], selected, hovered, onSelect, onView, target, userLoc, className = '', children }) {
  const ref = useRef(null)
  return (
    <div ref={ref} className={`relative overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer center={[46.2, -63.4]} zoom={6} minZoom={3} scrollWheelZoom className="absolute inset-0" worldCopyJump attributionControl>
        <TileLayer url={OSM_URL} attribution={OSM_ATTR} className="osm-tiles" maxZoom={19} />
        <Layers stores={stores} pilots={pilots} selected={selected} hovered={hovered} onSelect={onSelect} onView={onView} userLoc={userLoc} />
        <Camera target={target} />
      </MapContainer>
      {children}
    </div>
  )
}
