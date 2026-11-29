import {
  ArrowLeft, Baby, Check, ChefHat, Clock, Heart, LocateFixed, MapPin, Minus, Plus, Refrigerator, ShieldAlert,
  Leaf, Printer, Recycle, Salad, Sparkles, Star, Store, Target, Users, Wallet, Wheat, ZoomIn,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import MapView from '../../components/MapView'
import { Button, ErrorBox, Spinner, Toggle } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, DIET_LABELS, label, money0 } from '../../lib/format'

const STEPS = [
  { key: 'table', title: "Who's at the table?", sub: 'Tell us who you cook for.', icon: Users, side: 'Household', required: true },
  { key: 'budget', title: "What's your weekly grocery budget?", sub: 'For the dinners we plan. Staples you already have are not counted.', icon: Wallet, side: 'Budget', required: true },
  { key: 'value', title: 'How do you like to shop?', sub: 'This decides how hard we chase the lowest price.', icon: Target, side: 'Shopping style' },
  { key: 'allergies', title: 'Any allergies at home?', sub: 'Hard stop: we never plan a meal with these, and we only trust human-verified product data.', icon: ShieldAlert, side: 'Allergies', required: true },
  { key: 'diets', title: 'Any diets we should follow?', sub: "Pick all that apply. Leave blank if you eat everything.", icon: Wheat, side: 'Diets' },
  { key: 'taste', title: 'What does your family love?', sub: 'Pick favourite cuisines and tell us what to skip.', icon: Heart, side: 'Tastes', required: true },
  { key: 'kitchen', title: 'How much time do you have?', sub: 'Your longest weeknight cook time, and your comfort level.', icon: Clock, side: 'Kitchen' },
  { key: 'rhythm', title: "What's your week like?", sub: "How many dinners to plan, and what's already in your pantry.", icon: Refrigerator, side: 'Week & pantry' },
  { key: 'store', title: 'Where do you shop?', sub: 'Deals, markdowns and stock come from this store.', icon: Store, side: 'Store', required: true },
  { key: 'priorities', title: 'What matters most to you?', sub: 'We weigh these when choosing between good options.', icon: Sparkles, side: 'Priorities' },
]

const TIERS = [
  { id: 'tight', label: 'Tight', sym: '$', perPersonMeal: 2.5, blurb: 'Pantry-smart dinners, legumes and markdowns doing the heavy lifting.' },
  { id: 'lean', label: 'Lean', sym: '$$', perPersonMeal: 3.5, blurb: 'Mostly flyer deals, a protein most nights, little waste.' },
  { id: 'moderate', label: 'Moderate', sym: '$$$', perPersonMeal: 5, blurb: 'Deals first, with room for fresh fish or a Sunday roast.' },
  { id: 'comfortable', label: 'Comfortable', sym: '$$$$', perPersonMeal: 7, blurb: 'Better cuts and more choice, still guided by the flyer.' },
  { id: 'generous', label: 'Generous', sym: '$$$$$', perPersonMeal: 10, blurb: 'Quality first: premium seafood and local specialties.' },
]

// mirrors backend serialize.personality() so the sidebar updates instantly
function personality(h) {
  if (h.price_sensitivity === 'save_max' && h.reduce_waste) return 'The Thrifty Planner'
  if (h.prefer_local) return 'The Maritime Loyalist'
  if (h.kids >= 2) return 'The Family Feeder'
  if (h.healthy) return 'The Fresh Fan'
  if (h.price_sensitivity === 'quality') return 'The Weeknight Foodie'
  if (h.max_cook_min <= 25) return 'The Speed Cook'
  return 'The Balanced Household'
}

const eaters = (h) => Math.max(1, h.adults + 0.6 * h.kids)

function Stepper({ value, onChange, min = 0, max = 8, label: l, icon: Icon }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-line p-4">
      <div className="flex items-center gap-3 font-semibold"><Icon className="size-5 text-primary" /> {l}</div>
      <div className="flex items-center gap-3">
        <button aria-label={`Fewer ${l}`} onClick={() => onChange(Math.max(min, value - 1))} className="grid size-10 place-items-center rounded-full border border-line hover:bg-surface-2"><Minus className="size-4" /></button>
        <span className="w-8 text-center text-2xl font-extrabold num" aria-live="polite">{value}</span>
        <button aria-label={`More ${l}`} onClick={() => onChange(Math.min(max, value + 1))} className="grid size-10 place-items-center rounded-full border border-line hover:bg-surface-2"><Plus className="size-4" /></button>
      </div>
    </div>
  )
}

function ChipPick({ options, selected, onToggle, labels = {}, tone = 'primary' }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o)
        return (
          <button key={o} onClick={() => onToggle(o)} aria-pressed={on}
            className={`rounded-full border px-4 py-2 font-semibold transition ${on
              ? tone === 'danger' ? 'border-danger bg-danger-soft text-danger' : 'border-primary bg-primary-soft text-primary'
              : 'border-line hover:bg-surface-2'}`}>
            {on && <Check className="inline size-4 mr-1 -mt-0.5" />}{labels[o] || label(o)}
          </button>
        )
      })}
    </div>
  )
}

function Choice({ options, value, onChange, cols = 3 }) {
  return (
    <div className={`grid gap-3 sm:grid-cols-${cols}`}>
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} aria-pressed={value === o.id}
          className={`rounded-2xl border-2 p-4 text-left transition ${value === o.id ? 'border-info bg-info/10' : 'border-line hover:bg-surface-2'}`}>
          {o.top && <div className="text-sm font-bold text-muted">{o.top}</div>}
          <div className="font-bold">{o.label}</div>
          {o.d && <div className="text-sm text-muted mt-1">{o.d}</div>}
        </button>
      ))}
    </div>
  )
}

export default function Setup() {
  const { meta, refresh } = useApp()
  const nav = useNavigate()
  const [h, setH] = useState(null)
  const [cities, setCities] = useState([])
  const [step, setStep] = useState(0)
  const [answered, setAnswered] = useState(new Set())
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reveal, setReveal] = useState(null)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    api('/household').then((d) => {
      setH(d)
      if (d.completed_onboarding) setAnswered(new Set(STEPS.map((_, i) => i)))
    }).catch(setErr)
    api('/cities').then(setCities).catch(() => {})
  }, [])

  const set = (patch) => setH((x) => ({ ...x, ...patch }))
  const toggleIn = (field, v) => setH((x) => ({ ...x, [field]: x[field].includes(v) ? x[field].filter((y) => y !== v) : [...x[field], v] }))
  const allStores = useMemo(() => cities.flatMap((c) => c.stores), [cities])
  const store = allStores.find((s) => s.id === h?.store_id)

  if (err && !h) return <div className="p-8"><ErrorBox error={err} /></div>
  if (!h || !meta) return <Spinner />

  const S = STEPS[step]
  const canNext = step !== 8 || !!h.store_id
  const tierIdx = (() => {
    const pp = h.budget_weekly / Math.max(1, h.dinners_per_week) / eaters(h)
    let best = 0
    TIERS.forEach((t, i) => { if (Math.abs(t.perPersonMeal - pp) < Math.abs(TIERS[best].perPersonMeal - pp)) best = i })
    return best
  })()

  const payload = () => ({
    adults: h.adults, kids: h.kids, budget_weekly: Math.round(h.budget_weekly), budget_flex_pct: h.budget_flex_pct,
    price_sensitivity: h.price_sensitivity, allergens: h.allergens, diets: h.diets, cuisines: h.cuisines, dislikes: h.dislikes,
    max_cook_min: h.max_cook_min, skill: h.skill, dinners_per_week: h.dinners_per_week, lunch_leftovers: h.lunch_leftovers,
    pantry: h.pantry, store_id: h.store_id, prefer_local: h.prefer_local, prefer_points: h.prefer_points,
    reduce_waste: h.reduce_waste, kid_friendly: h.kid_friendly, healthy: h.healthy, large_text: h.large_text,
    print_friendly: h.print_friendly,
  })

  const next = async () => {
    setErr(null)
    const a = new Set(answered); a.add(step); setAnswered(a)
    if (step < STEPS.length - 1) { setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setBusy(true)
    try {
      await api('/household', { method: 'PUT', body: { ...payload(), completed_onboarding: true } })
      const plan = await api('/plans/generate', { method: 'POST', body: { keep_locked: false } })
      await refresh()
      setReveal(plan)
    } catch (e) { setErr(e) } finally { setBusy(false) }
  }

  const locate = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords
      const nearest = [...allStores].sort((a, b) => ((a.lat - latitude) ** 2 + (a.lng - longitude) ** 2) - ((b.lat - latitude) ** 2 + (b.lng - longitude) ** 2))[0]
      if (nearest) set({ store_id: nearest.id, city_id: nearest.city_id })
      setLocating(false)
    }, () => setLocating(false), { timeout: 8000 })
  }

  if (reveal) return <Reveal plan={reveal} onShow={() => nav('/plan')} />

  const sideValue = (i) => {
    switch (STEPS[i].key) {
      case 'table': return `${h.adults} adult${h.adults !== 1 ? 's' : ''}${h.kids ? `, ${h.kids} kid${h.kids !== 1 ? 's' : ''}` : ''}`
      case 'budget': return `${money0(h.budget_weekly)} / week`
      case 'value': return { save_max: 'Save the most', balanced: 'Balanced', quality: 'Quality first' }[h.price_sensitivity]
      case 'allergies': return h.allergens.length ? h.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ') : 'None'
      case 'diets': return h.diets.length ? h.diets.map((d) => DIET_LABELS[d]).join(', ') : 'No restrictions'
      case 'taste': return h.cuisines.length ? `${h.cuisines.length} favourite${h.cuisines.length > 1 ? 's' : ''}` : 'Open to anything'
      case 'kitchen': return `≤ ${h.max_cook_min} min · ${label(h.skill)}`
      case 'rhythm': return `${h.dinners_per_week} dinners · ${h.pantry.length} pantry items`
      case 'store': return store ? store.name.replace(' (Demo)', '') : null
      case 'priorities': return [h.prefer_local && 'Local', h.prefer_points && 'Scene+', h.reduce_waste && 'Less waste', h.kid_friendly && 'Kids', h.healthy && 'Healthy'].filter(Boolean).join(', ') || 'Balanced'
      default: return ''
    }
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_380px]">
      {/* MAIN STEP CARD */}
      <section className="card anim-page overflow-hidden">
        <div className="px-6 pt-6 sm:px-10 sm:pt-8">
          <div className="flex items-center justify-between">
            <div className="eyebrow">Step {step + 1} of {STEPS.length}</div>
            <div className="text-sm font-semibold text-muted">{S.side}</div>
          </div>
          <div className="mt-5 flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><S.icon className="size-6" /></span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{S.title}</h1>
              <p className="mt-1 text-muted">{S.sub}</p>
            </div>
          </div>
          {/* progress track: kitchen → store, LocalLink-style */}
          <div className="mt-8 mb-2" aria-hidden>
            <div className="relative h-8">
              <div className="absolute left-0 right-0 top-1/2 h-0.5 -translate-y-1/2 bg-line" />
              <div className="absolute left-0 top-1/2 h-0.5 -translate-y-1/2 bg-primary transition-all" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
              {STEPS.map((_, i) => (
                <span key={i} className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${i <= step ? 'bg-primary' : 'bg-line'}`} style={{ left: `${(i / (STEPS.length - 1)) * 100}%` }} />
              ))}
              <span className="absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-primary bg-surface text-primary transition-all" style={{ left: `${(step / (STEPS.length - 1)) * 100}%` }}>
                <ChefHat className="size-4" />
              </span>
            </div>
            <div className="mt-2 flex justify-between text-xs font-semibold text-muted">
              <span>Your kitchen</span><span className="flex items-center gap-1"><MapPin className="size-3" />{store ? store.city : 'Your store'}</span>
            </div>
          </div>
        </div>

        <div key={step} className="anim-step border-t border-line px-6 py-8 sm:px-10 min-h-[340px]">
          {S.key === 'table' && (
            <div className="space-y-3 max-w-xl">
              <Stepper icon={Users} label="Adults & teens" value={h.adults} min={1} onChange={(v) => set({ adults: v })} />
              <Stepper icon={Baby} label="Kids under 12" value={h.kids} onChange={(v) => set({ kids: v, kid_friendly: v > 0 ? h.kid_friendly || true : h.kid_friendly })} />
              <p className="text-sm text-muted">We portion recipes for {eaters(h).toFixed(1).replace('.0', '')} adult-sized servings per dinner.</p>
            </div>
          )}

          {S.key === 'budget' && (
            <div>
              <div className="text-center">
                <div className="flex items-baseline justify-center gap-2">
                  <span className="text-4xl font-bold text-muted">$</span>
                  <span className="text-7xl font-extrabold num">{Math.round(h.budget_weekly)}</span>
                </div>
                <div className="mt-2 flex items-center justify-center gap-2 text-muted">
                  per week <span className="rounded-full border-2 border-info px-3 py-0.5 text-sm font-bold text-info">{TIERS[tierIdx].label}</span>
                </div>
                <div className="mt-2 text-muted">≈ {money0(h.budget_weekly / Math.max(1, h.dinners_per_week) / eaters(h))} per person per dinner</div>
              </div>
              <div className="mt-6 flex items-center gap-3 rounded-2xl bg-primary-soft px-5 py-4 text-primary font-semibold">
                <Sparkles className="size-5 shrink-0" /> {TIERS[tierIdx].blurb}
              </div>
              <input type="range" min={30} max={400} step={5} value={h.budget_weekly} onChange={(e) => set({ budget_weekly: +e.target.value })}
                aria-label="Weekly budget" className="mt-8 w-full accent-[var(--info)]" />
              <div className="flex justify-between text-sm text-muted"><span>$30</span><span>$400+</span></div>
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {TIERS.map((t, i) => (
                  <button key={t.id} aria-pressed={i === tierIdx}
                    onClick={() => set({ budget_weekly: Math.round(t.perPersonMeal * eaters(h) * h.dinners_per_week / 5) * 5 })}
                    className={`rounded-xl border-2 py-3 text-center font-semibold transition ${i === tierIdx ? 'border-info bg-info/10 text-info' : 'border-line hover:bg-surface-2'}`}>
                    <div className="text-xs">{t.sym}</div>{t.label}
                  </button>
                ))}
              </div>
              <div className="mt-6">
                <div className="text-sm font-semibold mb-2">How strict is it?</div>
                <Choice cols={3} value={String(h.budget_flex_pct)} onChange={(v) => set({ budget_flex_pct: +v })} options={[
                  { id: '0', label: 'Hard limit', d: 'Never go over.' }, { id: '5', label: 'A little wiggle', d: 'Up to 5% over for a great deal.' },
                  { id: '10', label: 'Flexible', d: 'Up to 10% over.' }]} />
              </div>
            </div>
          )}

          {S.key === 'value' && (
            <Choice value={h.price_sensitivity} onChange={(v) => set({ price_sensitivity: v })} options={[
              { id: 'save_max', top: '$', label: 'Save the most', d: 'Chase every deal and markdown, and stretch every pack.' },
              { id: 'balanced', top: '$$', label: 'Balanced', d: 'Good deals, good variety, no compromise on dinner.' },
              { id: 'quality', top: '$$$', label: 'Quality first', d: 'Fresh, local and favourite cuisines lead; deals help.' }]} />
          )}

          {S.key === 'allergies' && (
            <div className="space-y-5">
              <ChipPick tone="danger" options={meta.allergens} selected={h.allergens} labels={ALLERGEN_LABELS} onToggle={(v) => toggleIn('allergens', v)} />
              <button onClick={() => set({ allergens: [] })} aria-pressed={!h.allergens.length}
                className={`rounded-full border px-4 py-2 font-semibold ${!h.allergens.length ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>
                {!h.allergens.length && <Check className="inline size-4 mr-1 -mt-0.5" />}No allergies in our home
              </button>
              <div className="rounded-2xl border border-line bg-surface-2 p-4 text-sm text-muted">
                <b className="text-ink">How we keep this safe:</b> allergen tags come from product data verified by a person on the nutrition team.
                Products still awaiting review are left out of your plan entirely. Always read the label too.
              </div>
            </div>
          )}

          {S.key === 'diets' && <ChipPick options={meta.diets} selected={h.diets} labels={DIET_LABELS} onToggle={(v) => toggleIn('diets', v)} />}

          {S.key === 'taste' && (
            <div className="space-y-6">
              <ChipPick options={meta.cuisines} selected={h.cuisines} labels={CUISINE_LABELS} onToggle={(v) => toggleIn('cuisines', v)} />
              <label className="block max-w-xl">
                <span className="font-semibold">Anything to skip?</span>
                <span className="block text-sm text-muted">Comma-separated, e.g. mushroom, cilantro</span>
                <input value={h.dislikes} onChange={(e) => set({ dislikes: e.target.value })} className="mt-2 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" placeholder="mushroom, olives" />
              </label>
            </div>
          )}

          {S.key === 'kitchen' && (
            <div className="space-y-6">
              <div>
                <div className="font-semibold mb-2">Longest weeknight cook time</div>
                <div className="flex flex-wrap gap-2">
                  {[20, 30, 45, 60, 90].map((m) => (
                    <button key={m} onClick={() => set({ max_cook_min: m })} aria-pressed={h.max_cook_min === m}
                      className={`rounded-xl border-2 px-5 py-3 font-bold ${h.max_cook_min === m ? 'border-info bg-info/10 text-info' : 'border-line'}`}>
                      {m === 90 ? '90+ min' : `${m} min`}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-semibold mb-2">Cooking comfort</div>
                <Choice value={h.skill} onChange={(v) => set({ skill: v })} options={[
                  { id: 'beginner', label: 'Keep it simple', d: 'Easy recipes only.' },
                  { id: 'comfortable', label: 'Comfortable', d: 'Happy with a roast or a curry.' },
                  { id: 'confident', label: 'Confident', d: 'Bring on anything.' }]} />
              </div>
            </div>
          )}

          {S.key === 'rhythm' && (
            <div className="space-y-6">
              <div>
                <div className="font-semibold mb-2">Dinners to plan this week</div>
                <div className="flex flex-wrap gap-2">
                  {[3, 4, 5, 6, 7].map((n) => (
                    <button key={n} onClick={() => set({ dinners_per_week: n })} aria-pressed={h.dinners_per_week === n}
                      className={`size-14 rounded-xl border-2 text-xl font-extrabold ${h.dinners_per_week === n ? 'border-info bg-info/10 text-info' : 'border-line'}`}>{n}</button>
                  ))}
                </div>
              </div>
              <Toggle checked={h.lunch_leftovers} onChange={(v) => set({ lunch_leftovers: v })} label="Make extra for lunch leftovers" hint="Portions grow by 50%." />
              <div>
                <div className="font-semibold">Already in your pantry?</div>
                <div className="text-sm text-muted mb-2">We won't make you buy these again.</div>
                <ChipPick options={meta.pantry_staples} selected={h.pantry} onToggle={(v) => toggleIn('pantry', v)} />
              </div>
            </div>
          )}

          {S.key === 'store' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <select value={h.city_id || ''} onChange={(e) => set({ city_id: +e.target.value, store_id: cities.find((c) => c.id === +e.target.value)?.stores[0]?.id })}
                  aria-label="City" className="h-11 rounded-xl border border-line bg-surface-2 px-3 font-semibold">
                  <option value="" disabled>Choose your city…</option>
                  {cities.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.province}</option>)}
                </select>
                <Button variant="ghost" onClick={locate} busy={locating}><LocateFixed className="size-4" /> Use my location</Button>
              </div>
              <MapView className="h-80" maxZoom={12}
                markers={(h.city_id ? cities.find((c) => c.id === h.city_id)?.stores || [] : allStores).map((s, i) => ({
                  id: s.id, lat: s.lat, lng: s.lng, n: i + 1, tone: s.id === h.store_id ? 'accent' : '',
                  label: s.name.replace(' (Demo)', ''), onClick: () => set({ store_id: s.id, city_id: s.city_id }),
                }))}
                showLabels={!!h.city_id} />
              <div className="grid gap-2 sm:grid-cols-2">
                {(h.city_id ? cities.find((c) => c.id === h.city_id)?.stores || [] : []).map((s) => (
                  <button key={s.id} onClick={() => set({ store_id: s.id })} aria-pressed={h.store_id === s.id}
                    className={`rounded-xl border-2 p-3 text-left ${h.store_id === s.id ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface-2'}`}>
                    <div className="font-bold">{s.name}</div><div className="text-sm text-muted">{s.banner} · {s.hours}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {S.key === 'priorities' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle checked={h.prefer_local} onChange={(v) => set({ prefer_local: v })} icon={Leaf} label="Buy Atlantic local" hint="Favour PEI, NS & NB growers and makers." />
              <Toggle checked={h.prefer_points} onChange={(v) => set({ prefer_points: v })} icon={Star} label="Earn Scene+ points" hint="Lean into bonus-point offers." />
              <Toggle checked={h.reduce_waste} onChange={(v) => set({ reduce_waste: v })} icon={Recycle} label="Waste less food" hint="Reuse ingredients across the week." />
              <Toggle checked={h.kid_friendly} onChange={(v) => set({ kid_friendly: v })} icon={Baby} label="Kid-approved" hint="Favour dinners kids actually eat." />
              <Toggle checked={h.healthy} onChange={(v) => set({ healthy: v })} icon={Salad} label="Healthier picks" hint="More veg, lean proteins, whole grains." />
              <Toggle checked={h.large_text} onChange={(v) => set({ large_text: v })} icon={ZoomIn} label="Larger text" hint="Bigger type across the app." />
              <Toggle checked={h.print_friendly} onChange={(v) => set({ print_friendly: v })} icon={Printer} label="I'll print my list" hint="We'll lead with the printable version." />
            </div>
          )}
          {err && <div className="mt-6"><ErrorBox error={err} /></div>}
        </div>

        <div className="flex gap-3 border-t border-line px-6 py-5 sm:px-10">
          <Button variant="ghost" size="lg" className="flex-1" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" /> Back</Button>
          <Button size="lg" className="flex-[2]" onClick={next} busy={busy} disabled={!canNext}>
            {step === STEPS.length - 1 ? (busy ? 'Building your week…' : 'Build my week') : 'Next'}
          </Button>
        </div>
      </section>

      {/* SIDEBAR: summary + "your week so far" */}
      <aside className="space-y-4 lg:sticky lg:top-20 self-start">
        <div className="card overflow-hidden">
          <FoodImg kind="cities" k={store?.city || 'Halifax'} className="h-36" rounded="">
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
            <div className="absolute bottom-3 left-4 text-white">
              <div className="text-xl font-extrabold">{store?.city || 'Your city'}</div>
              <div className="text-sm text-white/85">{store ? store.name.replace(' (Demo)', '') : 'Pick a store in step 9'}</div>
            </div>
          </FoodImg>
          <div className="p-4 space-y-3">
            <div className="flex justify-between font-semibold"><span>Budget</span><span className="num">{money0(h.budget_weekly)} / week</span></div>
            <div className="flex gap-1" aria-hidden>{TIERS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= tierIdx ? 'bg-info' : 'bg-line'}`} />)}</div>
            <div className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3">
              <Sparkles className="size-5 text-primary" />
              <div>
                <div className="eyebrow !text-[0.65rem]">Your kitchen personality</div>
                <div className="font-bold">{personality(h)}</div>
              </div>
            </div>
            <div className="text-sm text-muted">{answered.size} of {STEPS.length} answered</div>
          </div>
        </div>
        <div className="card p-5">
          <div className="eyebrow">Your week so far</div>
          <div className="text-sm text-muted mb-3">Tap any step to jump to it.</div>
          <ol className="relative">
            {STEPS.map((s, i) => {
              const done = answered.has(i)
              return (
                <li key={s.key} className="relative pl-11 pb-4 last:pb-0">
                  {i < STEPS.length - 1 && <span className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${done ? 'bg-primary' : 'bg-line'}`} />}
                  <button onClick={() => setStep(i)} className="text-left w-full">
                    <span className={`absolute left-0 top-0 grid size-8 place-items-center rounded-full text-sm font-bold ${done ? 'bg-primary text-white' : i === step ? 'border-2 border-primary text-primary' : 'border border-line text-muted'}`}>
                      {done ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className={`block font-semibold ${i === step ? 'text-primary' : ''}`}>{s.side}{s.required && !done && <span className="text-danger"> *</span>}</span>
                    <span className="block text-sm text-muted">{done || i === step ? sideValue(i) || 'Needs an answer' : s.required ? 'Needs an answer' : 'Optional'}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      </aside>
    </div>
  )
}

/** The LocalLink-style "Day 1 is ready" reveal, on a map of the shopper's store. */
function Reveal({ plan, onShow }) {
  const s = plan.store
  return (
    <div className="relative h-[calc(100dvh-4rem)]">
      <MapView className="absolute inset-0 !rounded-none !border-0" maxZoom={14}
        markers={[{ id: s.id, lat: s.lat, lng: s.lng, n: '', tone: 'accent', label: s.name.replace(' (Demo)', '') }]} />
      <div className="absolute left-4 top-4 z-[500] rounded-full bg-surface/90 px-4 py-2 font-bold text-primary backdrop-blur">Shopping at {s.city}</div>
      <div className="anim-rise absolute inset-x-4 bottom-8 z-[500] mx-auto max-w-xl card p-6">
        <div className="flex items-center gap-3 text-sm">
          <span className="size-3 rounded-full border-2 border-primary" /> <b>Your kitchen</b>
          <span className="flex-1 border-t-2 border-dashed border-line" />
          <b className="text-primary">{s.name.replace(' (Demo)', '')}</b> <span className="size-3 rounded-full bg-primary" />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold">Your week is ready</h2>
        <p className="text-muted mt-1">
          {plan.meals.length} dinners planned · {money0(plan.total_cost)} of {money0(plan.budget)} · you save {money0(plan.savings)} on this week's deals.
        </p>
        <div className="mt-5 flex justify-end"><Button size="lg" onClick={onShow}>Show my week</Button></div>
      </div>
    </div>
  )
}
