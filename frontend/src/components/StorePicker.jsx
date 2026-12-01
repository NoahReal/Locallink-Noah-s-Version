import { Check, LocateFixed, MapPin, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { BANNERS, PROVINCES, km } from '../lib/banners'
import { getLocation } from '../lib/locate'
import { baseCity, townsByProvince, useDirectory } from '../lib/directory'
import { t } from '../lib/i18n'
import MapView from './MapView'
import { Button, ErrorBox, Spinner } from './ui'

/**
 * Setup question 9: any town with an Empire store, then any store in it.
 * Pilot stores (store-level stock and same-day markdowns) are listed first; every other real store is added on the
 * server the first time someone picks it and plans from the shared catalog, its banner's prices and the chain flyer.
 */
const fmtKm = (d) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d < 10 ? d.toFixed(1) : Math.round(d)} km`)

export default function StorePicker({ h, set, cities, onStoreAdded }) {
  const dir = useDirectory()
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState(null)
  const allStores = useMemo(() => cities.flatMap((c) => c.stores.map((s) => ({ ...s, cityName: c.name, province: c.province }))), [cities])
  const current = allStores.find((s) => s.id === h.store_id)
  const groups = useMemo(() => (dir.stores ? townsByProvince(dir.stores) : []), [dir.stores])
  const townList = useMemo(() => groups.flatMap(([, list]) => list), [groups])
  const [town, setTown] = useState('')

  // start on the town of the store already chosen
  useEffect(() => {
    if (town || !current) return
    setTown(`${baseCity(current.cityName)}|${current.province}`)
  }, [current, town])

  if (dir.loading) return <Spinner label={t('Loading stores…')} />
  if (dir.error) return <ErrorBox error={dir.error} />

  const T = townList.find((x) => x.key === town)
  const pilots = T ? allStores.filter((s) => s.pilot && baseCity(s.cityName) === T.city && s.province === T.province) : []
  const isPicked = (e) => current && !current.pilot && current.name === e.label && baseCity(current.cityName) === e.city

  const pickEntry = async (e) => {
    setErr(null); setBusy(e.id)
    try {
      const st = await api(`/stores/directory/${e.num}`, { method: 'POST' })
      onStoreAdded?.(st)
      set({ store_id: st.id, city_id: st.city_id })
    } catch (x) { setErr(x) } finally { setBusy(null) }
  }

  const locate = async () => {
    setErr(null); setNote(null); setLocating(true)
    try {
      const [la, lo] = await getLocation()
      const d2 = (s) => (s.lat - la) ** 2 + ((s.lng - lo) * Math.cos((la * Math.PI) / 180)) ** 2
      const grocery = dir.stores.filter((s) => s.city && BANNERS[s.banner]?.kind === 'grocery')
      const near = [...grocery].sort((a, b) => d2(a) - d2(b))[0]
      const pilot = [...allStores.filter((s) => s.pilot)].sort((a, b) => d2(a) - d2(b))[0]
      const pick = pilot && (!near || d2(pilot) <= d2(near)) ? { ...pilot, isPilot: true } : near
      if (!pick) return
      setNote(t('Closest store to you: {store}, about {d}.', { store: pick.isPilot ? pick.name : pick.label, d: fmtKm(km([la, lo], [pick.lat, pick.lng])) }))
      if (pick.isPilot) {
        setTown(`${baseCity(pick.cityName)}|${pick.province}`)
        set({ store_id: pick.id, city_id: pick.city_id })
      } else {
        setTown(`${pick.city}|${pick.province}`)
        await pickEntry(pick)
      }
    } catch (x) { setErr(x) } finally { setLocating(false) }
  }

  const markers = T
    ? [...pilots.map((s) => ({ id: `p${s.id}`, lat: s.lat, lng: s.lng, label: s.name, tooltip: s.name, tone: s.id === h.store_id ? 'accent' : '',
        onClick: () => set({ store_id: s.id, city_id: s.city_id }) })),
       ...T.stores.map((e) => ({ id: e.id, lat: e.lat, lng: e.lng, label: e.label, tooltip: e.label, tone: isPicked(e) ? 'accent' : '',
        onClick: () => pickEntry(e) }))]
    : allStores.filter((s) => s.pilot).map((s) => ({ id: `p${s.id}`, lat: s.lat, lng: s.lng, tooltip: s.name, n: '' }))

  const card = (key, selected, onClick, title, sub, badge) => (
    <button key={key} onClick={onClick} aria-pressed={selected} disabled={!!busy}
      className={`rounded-lg border p-4 text-left transition disabled:opacity-70 ${selected ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line-strong hover:border-ink'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold leading-snug">{title}</div>
          <div className="mt-0.5 text-sm text-muted">{sub}</div>
          {badge}
        </div>
        {selected && <Check className="size-4 shrink-0 text-accent" aria-hidden />}
        {busy === key && <span className="text-xs text-muted">{t('Adding…')}</span>}
      </div>
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={town} onChange={(e) => setTown(e.target.value)} aria-label={t('Town or city')}
          className="h-11 max-w-full rounded-lg border border-line-strong bg-surface px-3 font-semibold">
          <option value="" disabled>{t('Choose your town or city…')}</option>
          {groups.map(([prov, list]) => (
            <optgroup key={prov} label={t(PROVINCES[prov])}>
              {list.map((x) => <option key={x.key} value={x.key}>{x.city}, {x.province} ({t(x.stores.length === 1 ? '{n} store' : '{n} stores', { n: x.stores.length })})</option>)}
            </optgroup>
          ))}
        </select>
        <Button variant="ghost" onClick={locate} busy={locating}><LocateFixed className="size-4" /> {t('Use my location')}</Button>
      </div>
      <p className="text-sm text-muted">{t('{n} towns and cities with an Empire store, from Sobeys and Foodland to IGA, Safeway, FreshCo and more.', { n: townList.length })}</p>
      <MapView className="h-72" maxZoom={13} showLabels={!!T} markers={markers} />
      <ErrorBox error={err} />
      {note && <p role="status" className="text-sm font-semibold text-primary">{note}</p>}
      {T && (
        <div className="grid gap-2 sm:grid-cols-2">
          {pilots.map((s) => card(`p${s.id}`, s.id === h.store_id, () => set({ store_id: s.id, city_id: s.city_id }), s.name,
            `${s.banner}${s.hours ? ` · ${t('open {hours}', { hours: s.hours })}` : ''}`,
            <div className="mt-2 inline-flex items-center gap-1 rounded bg-primary px-1.5 py-0.5 text-[0.7rem] font-semibold text-surface"><Sparkles className="size-3" aria-hidden />{t('Pilot store: same-day markdowns')}</div>))}
          {T.stores.map((e) => card(e.id, isPicked(e), () => pickEntry(e), e.label,
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: BANNERS[e.banner]?.color }} />{BANNERS[e.banner]?.name}{e.street ? ` · ${e.street}` : ''}</span>,
            BANNERS[e.banner]?.kind !== 'grocery'
              ? <div className="mt-2 text-xs text-muted">{t(BANNERS[e.banner]?.kind === 'pharmacy' ? 'Pharmacy with everyday groceries: some items may not be stocked.' : 'Convenience store: some items may not be stocked.')}</div>
              : null))}
        </div>
      )}
      {T && (
        <p className="flex items-start gap-1.5 text-xs text-muted"><MapPin className="mt-0.5 size-3.5 shrink-0" />
          {pilots.length
            ? t('Pilot stores add same-day markdowns. Every store plans from this week\'s flyer and Scene+ offers at its banner\'s prices.')
            : t('Plans use this week\'s flyer and Scene+ offers at this banner\'s prices. Same-day markdowns come when the store joins the pilot.')}
        </p>
      )}
    </div>
  )
}
