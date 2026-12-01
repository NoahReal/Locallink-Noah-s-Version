import { useEffect, useState } from 'react'
import { BANNERS, PROVINCE_ORDER } from './banners'

let dirPromise = null
/** Every real Empire store (public/data/empire-stores.json), loaded once and shared by every page. */
export function loadDirectory() {
  dirPromise ??= fetch('/data/empire-stores.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Store directory unavailable'))))
    .then((d) => {
      const f = d.fields
      const stores = d.stores.map(([id, ...row]) => {
        const o = { id: `e${id}`, num: id }
        f.forEach((k, i) => { o[k] = row[i] })
        return o
      })
      // same rule as the server (backend/app/directory.py): repeated names in a town get their street, or a number
      const groups = new Map()
      for (const s of stores) {
        if (!s.city) continue
        const k = `${s.name}|${s.city}|${s.province}`
        groups.set(k, [...(groups.get(k) || []), s])
      }
      for (const list of groups.values()) {
        const ids = list.map((s) => s.num).sort((a, b) => a - b)
        for (const s of list) {
          s.label = list.length < 2 ? s.name : s.street ? `${s.name} (${s.street})` : `${s.name} #${ids.indexOf(s.num) + 1}`
        }
      }
      return { stores, approximate: d.approximate, source: d.source }
    })
    .catch((e) => { dirPromise = null; throw e })
  return dirPromise
}

export function useDirectory() {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let live = true
    loadDirectory().then((d) => live && setState({ loading: false, ...d })).catch((error) => live && setState({ loading: false, error }))
    return () => { live = false }
  }, [])
  return state
}

/** Towns with at least one store, grouped by province in the usual east-to-west order. */
export function townsByProvince(stores) {
  const towns = new Map()
  for (const s of stores) {
    if (!s.city) continue
    const k = `${s.city}|${s.province}`
    const t = towns.get(k) || { key: k, city: s.city, province: s.province, stores: [] }
    t.stores.push(s)
    towns.set(k, t)
  }
  const kindRank = (s) => ({ grocery: 0, pharmacy: 1, convenience: 2 }[BANNERS[s.banner]?.kind] ?? 3)
  for (const t of towns.values()) t.stores.sort((a, b) => kindRank(a) - kindRank(b) || a.label.localeCompare(b.label))
  return PROVINCE_ORDER.map((p) => [p, [...towns.values()].filter((t) => t.province === p).sort((a, b) => a.city.localeCompare(b.city))])
    .filter(([, list]) => list.length)
}

/** Base name of a pilot city ("Sydney (Cape Breton)" -> "Sydney"). */
export const baseCity = (name) => (name || '').split(' (')[0]
