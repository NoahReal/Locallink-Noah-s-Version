import {
  ArrowRight, Check, Clock, Crosshair, Fuel, Layers, Loader2, LocateFixed, MapPin, Navigation, Pill, Search, ShoppingBag,
  Sparkles, Store as StoreIcon, Truck, X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CityPhoto, { useCityPhotos } from '../components/CityPhoto'
import LocatorMap from '../components/LocatorMap'
import { Button, Chip, ErrorBox, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { useApp, useLoad } from '../lib/app'
import { BANNERS, BANNER_ORDER, MARITIMES, PROVINCES, PROVINCE_ORDER, km } from '../lib/banners'
import { t, tx } from '../lib/i18n'

const KIND_ICON = { grocery: ShoppingBag, pharmacy: Pill, convenience: StoreIcon }
const fmtKm = (d) => (d < 10 ? `${d.toFixed(1)} km` : `${Math.round(d)} km`)
const DAYS = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun' }
const clock = (hm) => {
  const [h, m] = hm.split(':').map(Number)
  const hh = h % 24
  return `${hh % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${hh < 12 ? 'am' : 'pm'}`
}
/** Turns OpenStreetMap opening_hours like "Mo-Su 07:00-22:00; PH off" into "Daily 7am - 10pm". */
function prettyHours(raw) {
  if (!raw) return ''
  if (raw.trim() === '24/7') return t('Open 24 hours')
  const parts = raw.split(';').map((x) => x.trim()).filter((x) => x && !/^PH\b/.test(x)).slice(0, 2)
  const out = parts.map((part) => part.replace(/\b(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\b/g, (_, a, b) => `${clock(a)} - ${clock(b)}`)
    .replace(/^Mo-Su\b/, t('Daily')).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (d) => t(DAYS[d])))
  return out.join(' · ')
}
const placeOf = (s) => (s.city ? `${s.city}, ${s.province}` : t(PROVINCES[s.province] || s.province))

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function useDirectory() {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    fetch('/data/empire-stores.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Store directory unavailable'))))
      .then((d) => {
        const f = d.fields
        const stores = d.stores.map(([id, ...row]) => {
          const o = { id: `e${id}` }
          f.forEach((k, i) => { o[k] = row[i] })
          return o
        })
        setState({ loading: false, stores, approximate: d.approximate, source: d.source })
      })
      .catch((error) => setState({ loading: false, error }))
  }, [])
  return state
}

/** Counts up to `value` once it scrolls into view. */
function CountUp({ value, className = '' }) {
  const ref = useRef(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reduceMotion()) { setN(value); return }
    let raf, start
    const run = () => {
      const step = (ts) => {
        start ??= ts
        const p = Math.min(1, (ts - start) / 1100)
        setN(Math.round(value * (1 - (1 - p) ** 3)))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { run(); io.disconnect() } })
    if (ref.current) io.observe(ref.current)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [value])
  return <span ref={ref} className={className}>{n.toLocaleString()}</span>
}

/** Fades children up when they scroll into view. */
function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { rootMargin: '0px 0px -8% 0px' })
    if (ref.current) io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return <Tag ref={ref} className={`reveal ${on ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</Tag>
}

function BannerDot({ banner, className = 'size-2.5' }) {
  return <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: BANNERS[banner]?.color || 'var(--primary)' }} aria-hidden />
}

/** Every town with at least one Empire store, grouped by province, each with its photo. */
function TownsSection({ stores, photos, onPick }) {
  const [prov, setProv] = useState('all')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(24)
  const towns = useMemo(() => {
    const m = new Map()
    for (const s of stores) {
      if (!s.city) continue
      const key = `${s.city}|${s.province}`
      const x = m.get(key) || { city: s.city, prov: s.province, n: 0, banners: {}, pts: [] }
      x.n++; x.banners[s.banner] = (x.banners[s.banner] || 0) + 1; x.pts.push([s.lat, s.lng])
      m.set(key, x)
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.city.localeCompare(b.city))
  }, [stores])
  const provs = PROVINCE_ORDER.filter((p) => towns.some((x) => x.prov === p))
  const needle = q.trim().toLowerCase()
  const shown = towns.filter((x) => (prov === 'all' || x.prov === prov) && (!needle || x.city.toLowerCase().includes(needle)))
  useEffect(() => setLimit(24), [prov, needle])
  return (
    <section className="mt-16">
      <Reveal>
        <div className="kicker">{t('Where Empire operates')}</div>
        <h2 className="display mt-2 text-3xl sm:text-4xl">{t('{n} towns and cities with an Empire store.', { n: towns.length })}</h2>
        <p className="mt-3 max-w-2xl text-muted">{t('Pick a town to see its stores on the map.')}</p>
      </Reveal>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3">
          <Search className="size-4 text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Find a town')} aria-label={t('Find a town')} className="w-40 bg-transparent outline-none" />
        </label>
        <button onClick={() => setProv('all')} aria-pressed={prov === 'all'} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${prov === 'all' ? 'bg-primary text-surface' : 'bg-surface-2 text-muted hover:text-ink'}`}>{t('All provinces')}</button>
        {provs.map((p) => (
          <button key={p} onClick={() => setProv(p)} aria-pressed={prov === p} title={t(PROVINCES[p])}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${prov === p ? 'bg-primary text-surface' : 'bg-surface-2 text-muted hover:text-ink'}`}>{p}</button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.slice(0, limit).map((x, i) => (
          <Reveal key={`${x.city}|${x.prov}`} delay={(i % 4) * 50}>
            <button onClick={() => onPick(x.pts)} className="card lift group block w-full overflow-hidden text-left">
              <div className="h-28 overflow-hidden"><CityPhoto city={x.city} prov={x.prov} photos={photos} className="h-full w-full" imgClassName="transition duration-500 group-hover:scale-105" /></div>
              <div className="p-3">
                <div className="truncate font-serif text-lg font-semibold leading-tight">{x.city}</div>
                <div className="text-xs text-muted">{x.prov} · {t(x.n === 1 ? '{n} store' : '{n} stores', { n: x.n })}</div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {BANNER_ORDER.filter((b) => x.banners[b]).slice(0, 4).map((b) => (
                    <span key={b} className="inline-flex items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted">
                      <span className="size-1.5 rounded-full" style={{ background: BANNERS[b].color }} />{BANNERS[b].name}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          </Reveal>
        ))}
      </div>
      {!shown.length && <p className="mt-6 text-muted">{t('No town matches that search.')}</p>}
      {shown.length > limit && (
        <div className="mt-6 flex justify-center">
          <Button variant="ghost" onClick={() => setLimit((l) => l + 24)}>{t('Show more towns ({n} more)', { n: shown.length - limit })}</Button>
        </div>
      )}
    </section>
  )
}

export default function Stores() {
  const { me } = useApp()
  const [params, setParams] = useSearchParams()
  const dir = useDirectory()
  const photos = useCityPhotos()
  const cities = useLoad(() => api('/cities'), [])
  const pilotRes = useLoad(() => api('/stores'), [])
  const household = useLoad(() => (me?.role === 'customer' ? api('/household') : Promise.resolve(null)), [me?.role])

  const [on, setOn] = useState(() => new Set(BANNER_ORDER))
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('view')
  const [selected, setSelected] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [target, setTarget] = useState(null)
  const [view, setView] = useState(null)
  const [userLoc, setUserLoc] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locErr, setLocErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const mapRef = useRef(null)

  const pilots = useMemo(() => (pilotRes.data || []).map((p) => ({ ...p, id: `p${p.id}`, pid: p.id, banner: p.banner === 'Foodland' ? 'foodland' : 'sobeys', pilot: true })), [pilotRes.data])
  const all = dir.stores || []

  const counts = useMemo(() => {
    const c = {}
    for (const s of all) c[s.banner] = (c[s.banner] || 0) + 1
    return c
  }, [all])

  const needle = q.trim().toLowerCase()
  const filtered = useMemo(() => all.filter((s) => on.has(s.banner) && (!needle ||
    s.name.toLowerCase().includes(needle) || s.city.toLowerCase().includes(needle) ||
    s.province.toLowerCase() === needle || (PROVINCES[s.province] || '').toLowerCase().includes(needle))), [all, on, needle])

  // deep links from search: ?store=<pilot id> or ?city=<pilot city id>
  useEffect(() => {
    if (!pilots.length) return
    const sid = params.get('store'), cid = params.get('city')
    if (sid) {
      const p = pilots.find((x) => x.pid === +sid)
      if (p) { setSelected(p.id); setTarget({ center: [p.lat, p.lng], zoom: 14 }) }
    } else if (cid) {
      const list = pilots.filter((x) => x.city_id === +cid)
      if (list.length) { setTab('pilot'); setTarget({ bounds: list.map((x) => [x.lat, x.lng]), maxZoom: 13 }) }
    }
  }, [pilots.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const sel = useMemo(() => (selected ? (selected.startsWith('p') ? pilots.find((p) => p.id === selected) : all.find((s) => s.id === selected)) : null), [selected, pilots, all])
  const origin = userLoc?.center || (view ? [view.bounds.getCenter().lat, view.bounds.getCenter().lng] : null)

  const inView = useMemo(() => {
    if (!view) return []
    const b = view.bounds
    return filtered.filter((s) => b.contains([s.lat, s.lng]))
      .map((s) => ({ ...s, d: origin ? km(origin, [s.lat, s.lng]) : 0 }))
      .sort((a, b2) => a.d - b2.d)
  }, [filtered, view, origin?.[0], origin?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  const byProvince = useMemo(() => {
    const out = {}
    for (const s of filtered) {
      const p = (out[s.province] ||= { total: 0, mix: {}, pts: [] })
      p.total++; p.mix[s.banner] = (p.mix[s.banner] || 0) + 1; p.pts.push([s.lat, s.lng])
    }
    return out
  }, [filtered])
  const maxProv = Math.max(1, ...Object.values(byProvince).map((p) => p.total))
  const provinceCount = Object.keys(byProvince).length

  const select = useCallback((s, fly = true) => {
    setSelected(s.id)
    setMsg(null)
    if (fly) setTarget({ center: [s.lat, s.lng], zoom: Math.max(view?.zoom || 0, 14) })
  }, [view?.zoom])

  const toggle = (b) => setOn((cur) => {
    const next = new Set(cur)
    if (next.has(b) && next.size === 1) return new Set(BANNER_ORDER)
    next.has(b) ? next.delete(b) : next.add(b)
    return next
  })
  const only = (b) => { setOn(new Set([b])); const pts = all.filter((s) => s.banner === b).map((s) => [s.lat, s.lng]); setTarget({ bounds: pts, maxZoom: 9 }); mapRef.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }) }

  const locate = () => {
    setLocErr(null)
    if (!navigator.geolocation) { setLocErr(t('Location is not available in this browser.')); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = [pos.coords.latitude, pos.coords.longitude]
        setUserLoc({ center: c, accuracy: pos.coords.accuracy })
        setTarget({ center: c, zoom: 12 })
        setTab('view'); setLocating(false)
      },
      () => { setLocating(false); setLocErr(t('We could not get your location. Try searching for your town instead.')) },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    )
  }

  const nearestPilot = useMemo(() => {
    if (!sel || sel.pilot || !pilots.length) return null
    return pilots.map((p) => ({ p, d: km([sel.lat, sel.lng], [p.lat, p.lng]) })).sort((a, b) => a.d - b.d)[0]
  }, [sel, pilots])

  const choose = async (p) => {
    setBusy(true); setMsg(null)
    try {
      await api('/household', { method: 'PUT', body: { store_id: p.pid } })
      household.reload()
      setMsg(t('{store} is now your store. Re-plan your week to use its deals.', { store: p.name.replace(' (Demo)', '') }))
    } catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }

  if (dir.loading || cities.loading || pilotRes.loading) return <Spinner label={t('Loading stores…')} />
  if (dir.error || cities.error || pilotRes.error) return <ErrorBox error={dir.error || cities.error || pilotRes.error} />

  const total = all.length
  const bannerCount = Object.keys(counts).length
  const provinces = new Set(all.map((s) => s.province)).size
  const groceryOnly = BANNER_ORDER.filter((b) => BANNERS[b].kind === 'grocery')
  const allOn = on.size === BANNER_ORDER.length

  return (
    <div>
      {/* ---------- hero ---------- */}
      <section className="anim-page relative mb-8 overflow-hidden border-b border-line pb-8">
        <div className="kicker">{t('The Sobeys family of stores')}</div>
        <h1 className="display mt-3 max-w-4xl text-4xl sm:text-[3.4rem] leading-[1.05]">
          {tx('Every Empire store, {em}', { em: <em className="text-accent">{t('one map.')}</em> })}
        </h1>
        <p className="mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-muted">
          {t('Sobeys, Foodland, Safeway, IGA, FreshCo, Thrifty Foods, Farm Boy, Longo\'s and more, from St. John\'s to Victoria. Family Table runs at the 24 pilot stores marked FT; the rest show where it could go next.')}
        </p>
        <dl className="stagger mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[[total, t('stores on the map')], [bannerCount, t('banners')], [provinces, provinces > 10 ? t('provinces and territories') : t('provinces')], [pilots.length, t('Family Table pilot stores')]].map(([v, l], i) => (
            <div key={i} className="card-flat px-4 py-3.5">
              <dd className="font-serif text-[2.1rem] font-semibold leading-none num"><CountUp value={v} /></dd>
              <dt className="mt-1.5 text-sm text-muted">{l}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- banner filters ---------- */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t('Filter by banner')}>
        <button onClick={() => setOn(new Set(BANNER_ORDER))} aria-pressed={allOn}
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${allOn ? 'bg-primary text-surface' : 'bg-surface-2 text-muted hover:text-ink'}`}>{t('All banners')}</button>
        <button onClick={() => setOn(new Set(groceryOnly))} aria-pressed={on.size === groceryOnly.length && groceryOnly.every((b) => on.has(b))}
          className="rounded-full bg-surface-2 px-3.5 py-1.5 text-sm font-semibold text-muted transition hover:text-ink">{t('Grocery only')}</button>
        <span className="mx-1 hidden h-5 w-px bg-line-strong sm:block" />
        {BANNER_ORDER.filter((b) => counts[b]).map((b, i) => {
          const active = on.has(b)
          return (
            <button key={b} onClick={() => toggle(b)} aria-pressed={active} style={{ animationDelay: `${i * 35}ms`, '--c': BANNERS[b].color }}
              className={`anim-fade inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${active ? 'border-[var(--c)] bg-surface text-ink shadow-sm' : 'border-line text-muted opacity-60 hover:opacity-100'}`}>
              <BannerDot banner={b} className={`size-2.5 transition ${active ? '' : 'grayscale'}`} />
              {BANNERS[b].name}
              <span className="num text-xs font-medium text-muted">{counts[b]}</span>
            </button>
          )
        })}
      </div>

      {/* ---------- map + panel ---------- */}
      <div ref={mapRef} className="grid gap-5 lg:grid-cols-[minmax(0,370px)_1fr]">
        <aside className="card order-2 flex h-[480px] flex-col overflow-hidden lg:order-1 lg:h-[660px]">
          <div className="border-b border-line p-3">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 focus-within:border-primary">
              <Search className="size-4 text-muted" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Town, store or province')} aria-label={t('Search stores')}
                className="min-w-0 flex-1 bg-transparent outline-none" />
              {q && <button onClick={() => setQ('')} aria-label={t('Clear')} className="text-muted hover:text-ink"><X className="size-4" /></button>}
            </label>
            <div role="tablist" className="mt-3 grid grid-cols-3 rounded-lg bg-surface-2 p-1 text-sm">
              {[['view', t('In view')], ['prov', t('Provinces')], ['pilot', t('Pilot')]].map(([id, l]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={`rounded-md py-1.5 font-semibold transition ${tab === id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{l}</button>
              ))}
            </div>
          </div>

          {tab === 'view' && (
            <>
              <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                <span>{t('{n} stores in view', { n: inView.length.toLocaleString() })}</span>
                <span>{userLoc ? t('nearest to you') : t('nearest to map centre')}</span>
              </div>
              <ul className="flex-1 overflow-y-auto px-2 pb-2" onMouseLeave={() => setHovered(null)}>
                {inView.slice(0, 80).map((s) => {
                  const K = KIND_ICON[BANNERS[s.banner].kind]
                  return (
                    <li key={s.id}>
                      <button onClick={() => select(s)} onMouseEnter={() => setHovered(s.id)} onFocus={() => setHovered(s.id)}
                        className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${selected === s.id ? 'bg-primary-soft' : 'hover:bg-surface-2'}`}>
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg text-white transition group-hover:scale-105" style={{ background: BANNERS[s.banner].color }}><K className="size-4" aria-hidden /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{s.name}</span>
                          <span className="block truncate text-xs text-muted">{placeOf(s)}{s.flags?.includes('v') ? ` · ${t('Voilà')}` : ''}{s.flags?.includes('p') && BANNERS[s.banner].kind === 'grocery' ? ` · ${t('Pharmacy')}` : ''}</span>
                        </span>
                        {origin && <span className="num shrink-0 text-xs text-muted">{fmtKm(s.d)}</span>}
                      </button>
                    </li>
                  )
                })}
                {!inView.length && (
                  <li className="px-4 py-10 text-center text-sm text-muted">
                    {filtered.length ? t('No stores in this part of the map. Zoom out or search for a town.') : t('No stores match. Try another banner or search.')}
                  </li>
                )}
                {inView.length > 80 && <li className="px-4 py-3 text-center text-xs text-muted">{t('Showing the nearest 80. Zoom in to see the rest.')}</li>}
              </ul>
            </>
          )}

          {tab === 'prov' && (
            <ul className="flex-1 space-y-1 overflow-y-auto p-2">
              {PROVINCE_ORDER.filter((p) => byProvince[p]).map((p, i) => {
                const d = byProvince[p]
                return (
                  <li key={p}>
                    <button onClick={() => setTarget({ bounds: d.pts, maxZoom: 9 })} className="w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-surface-2">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold">{t(PROVINCES[p])}{MARITIMES.includes(p) && <span className="ml-2 text-xs font-semibold text-accent">{t('Maritimes')}</span>}</span>
                        <span className="num text-sm text-muted">{d.total}</span>
                      </span>
                      <span className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-surface-2" style={{ width: `${Math.max(8, (d.total / maxProv) * 100)}%` }}>
                        {BANNER_ORDER.filter((b) => d.mix[b]).map((b) => (
                          <span key={b} className="grow-x h-full" title={`${BANNERS[b].name}: ${d.mix[b]}`}
                            style={{ width: `${(d.mix[b] / d.total) * 100}%`, background: BANNERS[b].color, animationDelay: `${i * 40}ms` }} />
                        ))}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {tab === 'pilot' && (
            <div className="flex-1 overflow-y-auto p-2">
              <p className="px-2 pb-2 pt-1 text-sm text-muted">{t('Family Table runs at these stores today, with live flyer deals and Enjoy Tonight markdowns.')}</p>
              {cities.data.map((c) => {
                const list = pilots.filter((p) => p.city_id === c.id)
                if (!list.length) return null
                return (
                  <div key={c.id} className="mb-1">
                    <button onClick={() => setTarget({ bounds: list.map((p) => [p.lat, p.lng]), maxZoom: 13 })}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-surface-2">
                      <span className="font-serif text-lg font-semibold">{c.name} <span className="font-sans text-xs text-muted">{c.province}</span></span>
                      <Crosshair className="size-4 text-muted" aria-hidden />
                    </button>
                    {list.map((p) => (
                      <button key={p.id} onClick={() => select(p)} onMouseEnter={() => setHovered(p.id)}
                        className={`ml-2 flex w-[calc(100%-0.5rem)] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition ${selected === p.id ? 'bg-primary-soft' : 'hover:bg-surface-2'}`}>
                        <span className="truncate">{p.name.replace(' (Demo)', '')}</span>
                        <span className="num shrink-0 text-xs text-muted">{t('{n} deals', { n: p.deal_count })}</span>
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </aside>

        <div className="order-1 lg:order-2">
          <LocatorMap className="h-[460px] lg:h-[660px]" stores={filtered} pilots={pilots} selected={selected} hovered={hovered}
            onSelect={(s) => select(s, false)} onView={setView} target={target} userLoc={userLoc}>
            {/* camera shortcuts */}
            <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
              <div className="flex overflow-hidden rounded-lg border border-line bg-surface shadow-sm text-sm font-semibold">
                <button onClick={() => setTarget({ bounds: [[43.4, -66.5], [47.1, -59.8]], maxZoom: 8 })} className="px-3 py-1.5 hover:bg-surface-2">{t('Maritimes')}</button>
                <button onClick={() => setTarget({ bounds: [[42, -130], [60, -52]], maxZoom: 5 })} className="border-l border-line px-3 py-1.5 hover:bg-surface-2">{t('Canada')}</button>
              </div>
              <button onClick={locate} disabled={locating}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-surface shadow-md transition hover:bg-primary-strong disabled:opacity-70">
                {locating ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}{t('Near me')}
              </button>
              {locErr && <div className="max-w-[16rem] rounded-lg bg-surface px-3 py-2 text-xs text-danger shadow-md">{locErr}</div>}
            </div>

            {/* legend */}
            <div className="pointer-events-none absolute bottom-7 right-3 z-[500] hidden rounded-lg border border-line bg-surface/90 px-3 py-2 text-xs text-muted shadow-sm backdrop-blur sm:block">
              <div className="flex items-center gap-2"><span className="grid size-4 place-items-center rounded bg-primary text-[7px] font-bold text-surface">FT</span>{t('Family Table pilot store')}</div>
              <div className="mt-1 flex items-center gap-2"><span className="size-4 rounded-full" style={{ background: `conic-gradient(${BANNERS.sobeys.color} 0 50%, ${BANNERS.foodland.color} 0 75%, ${BANNERS.needs.color} 0)` }} />{t('Group of stores, ring shows the mix')}</div>
              {dir.approximate && <div className="mt-1">{t('Locations are approximate')}</div>}
            </div>

            {/* selected store drawer */}
            {sel && (
              <div key={sel.id} className="drawer-in absolute bottom-3 left-3 z-[600] w-[min(24rem,calc(100%-1.5rem))] rounded-xl border border-line bg-surface p-4 shadow-xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold text-white" style={{ background: BANNERS[sel.banner].color }}>{BANNERS[sel.banner].name}</span>
                      {sel.pilot && <Chip className="bg-primary text-surface"><Sparkles className="size-3" />{t('Family Table pilot')}</Chip>}
                    </div>
                    <h3 className="mt-2 font-serif text-xl font-semibold leading-tight">{sel.name.replace(' (Demo)', '')}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{sel.street ? `${sel.street}, ` : ''}{placeOf(sel)}</span>
                      {sel.hours && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{sel.pilot ? sel.hours : prettyHours(sel.hours)}</span>}
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} aria-label={t('Close')} className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink"><X className="size-4" /></button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sel.pilot && <><Chip>{t('{n} live deals', { n: sel.deal_count })}</Chip>{sel.markdown_count > 0 && <Chip className="bg-danger-soft text-danger">{t('{n} Enjoy Tonight', { n: sel.markdown_count })}</Chip>}</>}
                  {sel.flags?.includes('p') && <Chip className="bg-info/10 text-info"><Pill className="size-3" />{t('Pharmacy')}</Chip>}
                  {sel.flags?.includes('f') && <Chip><Fuel className="size-3" />{t('Fuel')}</Chip>}
                  {sel.flags?.includes('v') && <Chip className="bg-primary-soft text-primary"><Truck className="size-3" />{t('Voilà delivery and pickup')}</Chip>}
                </div>

                {!sel.pilot && (
                  <p className="mt-3 hidden text-sm leading-relaxed text-muted sm:block">
                    {t(BANNERS[sel.banner].blurb)}{' '}
                    {nearestPilot && t('The nearest Family Table pilot store is {store}, {d} away.', { store: nearestPilot.p.name.replace(' (Demo)', ''), d: fmtKm(nearestPilot.d) })}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {sel.pilot && me?.role === 'customer' && (household.data?.store_id === sel.pid
                    ? <Chip className="bg-ok-soft text-ok"><Check className="size-3" />{t('Your store')}</Chip>
                    : <Button size="sm" busy={busy} onClick={() => choose(sel)}>{t('Make this my store')}</Button>)}
                  {sel.pilot && me?.role !== 'customer' && <Link to="/" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-surface hover:bg-primary-strong">{t('Try Family Table here')}<ArrowRight className="size-3.5" /></Link>}
                  {!sel.pilot && nearestPilot && <Button size="sm" variant="soft" onClick={() => select(nearestPilot.p)}><Layers className="size-3.5" />{t('Show nearest pilot')}</Button>}
                  <a className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-sm font-semibold hover:bg-surface-2"
                    href={`https://www.openstreetmap.org/directions?to=${sel.lat}%2C${sel.lng}`} target="_blank" rel="noreferrer"><Navigation className="size-3.5" />{t('Directions')}</a>
                  {sel.osm && <a className="text-sm font-semibold text-primary underline-offset-2 hover:underline" href={`https://www.openstreetmap.org/${sel.osm}`} target="_blank" rel="noreferrer">{t('View on OpenStreetMap')}</a>}
                </div>
                {msg && <p className="mt-2 text-sm font-semibold text-primary">{msg}</p>}
                {!sel.pilot && dir.approximate && <p className="mt-2 text-xs text-muted">{t('Approximate location for the prototype.')}</p>}
              </div>
            )}
          </LocatorMap>
        </div>
      </div>

      {/* ---------- the family of banners ---------- */}
      <section className="mt-16">
        <Reveal>
          <div className="kicker">{t('Meet the family')}</div>
          <h2 className="display mt-2 text-3xl sm:text-4xl">{t('{n} banners, one grocery family.', { n: bannerCount })}</h2>
          <p className="mt-3 max-w-2xl text-muted leading-relaxed">{t('Each banner keeps its own character and neighbourhoods. Family Table is built to work across all of them, because the flyer, Scene+ and Voilà already do.')}</p>
        </Reveal>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BANNER_ORDER.filter((b) => counts[b]).map((b, i) => {
            const B = BANNERS[b]
            const K = KIND_ICON[B.kind]
            const share = counts[b] / total
            return (
              <Reveal key={b} delay={(i % 3) * 80} className="card lift group relative overflow-hidden p-5">
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: B.color }} aria-hidden />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl text-white transition group-hover:rotate-[-6deg] group-hover:scale-105" style={{ background: B.color }}><K className="size-5" aria-hidden /></span>
                    <div>
                      <h3 className="font-serif text-xl font-semibold leading-tight">{B.name}</h3>
                      <div className="text-xs text-muted">{t(B.region)}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-serif text-2xl font-semibold num leading-none"><CountUp value={counts[b]} /></div>
                    <div className="text-xs text-muted">{t('stores')}</div>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{t(B.blurb)}</p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${Math.max(3, share * 100 * 3)}%`, background: B.color }} />
                </div>
                <button onClick={() => only(b)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {t('Show on the map')}<ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
                </button>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* ---------- pilot cities ---------- */}
      <section className="mt-16">
        <Reveal>
          <div className="kicker">{t('Where the pilot runs')}</div>
          <h2 className="display mt-2 text-3xl sm:text-4xl">{t('Halifax first, then every Maritime metro.')}</h2>
        </Reveal>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {cities.data.map((c, i) => {
            const list = pilots.filter((p) => p.city_id === c.id)
            return (
              <Reveal key={c.id} delay={(i % 4) * 60}>
                <button onClick={() => { setTab('pilot'); setTarget({ bounds: list.map((p) => [p.lat, p.lng]), maxZoom: 13 }); mapRef.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }) }}
                  className="card lift group block w-full overflow-hidden text-left">
                  <div className="h-28 overflow-hidden"><CityPhoto city={c.name.replace(' (Cape Breton)', '')} prov={c.province} photos={photos} className="h-full w-full" imgClassName="transition duration-500 group-hover:scale-105" /></div>
                  <div className="p-3">
                    <div className="font-serif text-lg font-semibold leading-tight">{c.name}</div>
                    <div className="text-xs text-muted">{c.province} · {t(list.length === 1 ? '{n} pilot store' : '{n} pilot stores', { n: list.length })}</div>
                  </div>
                </button>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* ---------- every town with an Empire store ---------- */}
      <TownsSection stores={all} photos={photos} onPick={(pts) => { setTab('view'); setTarget({ bounds: pts, maxZoom: 13 }); mapRef.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }) }} />

      <p className="mt-10 text-xs text-muted">
        {t('Town photos from Wikipedia and Wikimedia Commons; photographers and licences are listed on the Credits page.')}{' '}
        {dir.approximate
          ? t('Store directory: an approximate prototype dataset (real towns, approximate positions). Pilot stores and all deals are synthetic. Maps © OpenStreetMap contributors.')
          : t('Store locations © OpenStreetMap contributors (ODbL). Pilot stores and all deals are synthetic.')}
      </p>
    </div>
  )
}
