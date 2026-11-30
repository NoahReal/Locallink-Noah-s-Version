import {
  ArrowLeft, ArrowRight, Baby, Check, Coffee, Cookie, Sandwich, Leaf, LocateFixed, Minus, Plus, Printer, Recycle, Salad, Star, Type, Users, UtensilsCrossed,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import MapView from '../../components/MapView'
import { Button, ErrorBox, Spinner, Toggle } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, DIET_LABELS, label, money, money0 } from '../../lib/format'
import { t, tx } from '../../lib/i18n'
import PantryPicker from '../../components/PantryPicker'
import LeaveOutPicker from '../../components/LeaveOutPicker'
import { AnimatePresence, motion } from 'motion/react'
import { AnimatedCheck, QuestionProgress, RollingNumber, StepSlide, TableSketch } from '../../components/SetupMotion'
import { DealCard, DealOut } from '../../components/HeroMotion'

export const STEPS = [
  { key: 'table', kicker: 'Your household', title: 'Who are you cooking for?', sub: 'We size every recipe and every pack to your table.', side: 'Household', required: true },
  { key: 'budget', kicker: 'Your budget', title: 'What do you want to spend on groceries each week?', sub: "For every meal you ask us to plan. Staples you already have aren't counted.", side: 'Budget', required: true },
  { key: 'value', kicker: 'Your style', title: 'When it comes to price, which sounds like you?', sub: 'This decides how hard we chase the lowest price.', side: 'Shopping style' },
  { key: 'allergies', kicker: 'Safety first', title: 'Does anyone at home have a food allergy?', sub: "We never plan a meal with these. We only trust product data a person has checked.", side: 'Allergies', required: true },
  { key: 'diets', kicker: 'Your table', title: 'Any way of eating we should follow?', sub: 'Pick any that apply, or skip if you eat everything.', side: 'Diets' },
  { key: 'taste', kicker: 'Your tastes', title: 'What does your family love to eat?', sub: 'Pick favourites, and tell us anything to leave out.', side: 'Tastes', required: true },
  { key: 'kitchen', kicker: 'Your evenings', title: 'How much time do you have on a weeknight?', sub: 'Your longest cook time, and how comfortable you are in the kitchen.', side: 'Kitchen' },
  { key: 'rhythm', kicker: 'Your week', title: 'Which meals should we plan?', sub: "Dinners, plus breakfasts, lunches and snacks if you like, and what's already in the cupboard.", side: 'Week & pantry' },
  { key: 'store', kicker: 'Your store', title: 'Where do you usually shop?', sub: 'Deals, markdowns and stock all come from this store.', side: 'Store', required: true },
  { key: 'priorities', kicker: 'Last one', title: 'What matters most to you?', sub: 'When two dinners are equally good, these break the tie.', side: 'Priorities' },
]

const TIERS = [
  { id: 'tight', label: 'Tight', perPlate: 2.5, blurb: 'Pantry-smart dinners, with beans, lentils and markdowns doing the heavy lifting.' },
  { id: 'lean', label: 'Lean', perPlate: 3.5, blurb: 'Mostly flyer deals, a protein most nights, very little waste.' },
  { id: 'moderate', label: 'Moderate', perPlate: 5, blurb: 'Deals first, with room for fresh fish or a Sunday roast.' },
  { id: 'comfortable', label: 'Comfortable', perPlate: 7, blurb: 'Better cuts and more choice, still guided by the flyer.' },
  { id: 'generous', label: 'Generous', perPlate: 10, blurb: 'Quality first: premium seafood and local specialties.' },
]

const eaters = (h) => Math.max(1, h.adults + 0.6 * h.kids)
// dinner-equivalents per week: breakfasts and snacks cost less than a dinner, lunches a bit less
const mealUnits = (h) => Math.max(1, h.dinners_per_week + (h.plan_breakfast ? (h.breakfasts_per_week ?? 7) * 0.3 : 0)
  + (h.plan_lunch && !h.lunch_leftovers ? (h.lunches_per_week ?? 5) * 0.55 : 0) + (h.plan_snacks ? (h.snacks_per_week ?? 7) * 0.15 : 0))

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** One meal type: how many times a week, with a row of seven day-dots that fill in. */
function MealCount({ icon: Icon, name, hint, value, min = 0, max = 7, onChange }) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${value ? 'bg-primary-soft text-primary' : 'bg-surface-2 text-muted'}`}><Icon className="size-5" /></span>
        <div className="min-w-0">
          <div className="font-serif text-xl font-semibold">{name}</div>
          <div className="text-sm text-muted">{hint}</div>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4">
        <div className="flex gap-1" aria-hidden>
          {DAY_LETTERS.map((d, i) => (
            <motion.span key={i} className="grid size-5 place-items-center sm:size-6 rounded-full text-[0.65rem] font-bold"
              animate={{ backgroundColor: i < value ? 'var(--primary)' : 'var(--surface-2)', color: i < value ? 'var(--surface)' : 'var(--muted)', scale: i === value - 1 ? [1, 1.2, 1] : 1 }}
              transition={{ duration: 0.25 }}>{d}</motion.span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button aria-label={`${t('Fewer')} ${name}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}
            className="grid size-10 place-items-center rounded-lg border border-line-strong hover:bg-surface-2 disabled:opacity-40"><Minus className="size-4" /></button>
          <span className="w-16 text-center" aria-live="polite">
            <span className="font-serif text-2xl font-semibold num">{value}</span>
            <span className="block text-[0.7rem] leading-none text-muted">{value ? t('per week') : t('skip')}</span>
          </span>
          <button aria-label={`${t('More')} ${name}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}
            className="grid size-10 place-items-center rounded-lg border border-line-strong hover:bg-surface-2 disabled:opacity-40"><Plus className="size-4" /></button>
        </div>
      </div>
    </div>
  )
}

function Counter({ value, onChange, min = 0, max = 8, label: l, hint }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-5 last:border-0">
      <div><div className="font-serif text-xl font-semibold">{l}</div><div className="text-sm text-muted">{hint}</div></div>
      <div className="flex items-center gap-4">
        <button aria-label={`Fewer ${l}`} onClick={() => onChange(Math.max(min, value - 1))} className="grid size-11 place-items-center rounded-lg border border-line-strong hover:bg-surface-2"><Minus className="size-4" /></button>
        <span className="w-8 text-center font-serif text-3xl font-semibold num" aria-live="polite">{value}</span>
        <button aria-label={`More ${l}`} onClick={() => onChange(Math.min(max, value + 1))} className="grid size-11 place-items-center rounded-lg border border-line-strong hover:bg-surface-2"><Plus className="size-4" /></button>
      </div>
    </div>
  )
}

function Pick({ options, selected, onToggle, labels = {}, tone = 'primary' }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {options.map((o) => {
        const on = selected.includes(o)
        const onCls = tone === 'danger' ? 'border-danger bg-danger-soft text-danger' : 'border-primary bg-primary-soft text-primary'
        return (
          <motion.button key={o} onClick={() => onToggle(o)} aria-pressed={on} whileTap={{ scale: 0.94 }}
            animate={on ? { scale: [1, 1.06, 1] } : { scale: 1 }} transition={{ duration: 0.25 }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 font-medium transition-colors ${on ? onCls : 'border-line-strong hover:border-ink'}`}>
            {on && <AnimatedCheck className="size-4" />}{t(labels[o] || label(o))}
          </motion.button>
        )
      })}
    </div>
  )
}

function Options({ options, value, onChange }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {options.map((o) => {
        const on = value === o.id
        return (
          <motion.button key={o.id} onClick={() => onChange(o.id)} aria-pressed={on} whileTap={{ scale: 0.97 }}
            animate={on ? { scale: [1, 1.035, 1] } : { scale: 1 }} transition={{ duration: 0.28 }}
            className={`rounded-xl border p-5 text-left transition-colors ${on ? 'border-primary bg-primary-soft/70 ring-1 ring-primary' : 'border-line-strong hover:border-ink'}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="font-serif text-lg font-semibold">{t(o.label)}</span>
              <span className={`mt-1 grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${on ? 'border-primary bg-primary text-surface' : 'border-line-strong'}`}>{on && <AnimatedCheck className="size-3.5" />}</span>
            </div>
            {o.d && <div className="mt-1.5 text-sm text-muted leading-relaxed">{t(o.d)}</div>}
          </motion.button>
        )
      })}
    </div>
  )
}

export default function Setup() {
  const { meta, refresh } = useApp()
  const nav = useNavigate()
  const [h, setH] = useState(null)
  const [cities, setCities] = useState([])
  const [params] = useSearchParams()
  const [dir, setDir] = useState(1)
  const [step, setStep] = useState(() => Math.min(9, Math.max(0, parseInt(params.get('step') || '0', 10) || 0)))
  const [answered, setAnswered] = useState(new Set())
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reveal, setReveal] = useState(null)
  const [locating, setLocating] = useState(false)
  const headingRef = useRef(null)
  const firstRender = useRef(true)
  // After each question change: jump to the top once the new question has rendered (scrolling before the
  // swap gets undone on phones by scroll anchoring), and move focus to the new question for screen readers.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }))
    // the new question mounts once the old one has slid out
    const id = setTimeout(() => headingRef.current?.focus({ preventScroll: true }), reduce ? 0 : 280)
    return () => clearTimeout(id)
  }, [step])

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

  if (err && !h) return <div className="mx-auto max-w-3xl p-8"><ErrorBox error={err} /></div>
  if (!h || !meta) return <Spinner />
  if (reveal) return <Reveal plan={reveal} onShow={() => nav('/plan')} />

  const S = STEPS[step]
  const canNext = step !== 8 || !!h.store_id
  const perPlate = h.budget_weekly / mealUnits(h) / eaters(h)
  const tierIdx = TIERS.reduce((best, tier, i) => (Math.abs(tier.perPlate - perPlate) < Math.abs(TIERS[best].perPlate - perPlate) ? i : best), 0)

  const payload = () => ({
    adults: h.adults, kids: h.kids, budget_weekly: Math.round(h.budget_weekly), budget_flex_pct: h.budget_flex_pct,
    price_sensitivity: h.price_sensitivity, allergens: h.allergens, diets: h.diets, cuisines: h.cuisines, dislikes: h.dislikes,
    max_cook_min: h.max_cook_min, skill: h.skill, dinners_per_week: h.dinners_per_week, lunch_leftovers: h.lunch_leftovers,
    plan_breakfast: h.plan_breakfast, plan_lunch: h.plan_lunch, plan_snacks: h.plan_snacks,
    breakfasts_per_week: h.breakfasts_per_week, lunches_per_week: h.lunches_per_week, snacks_per_week: h.snacks_per_week,
    pantry: h.pantry, store_id: h.store_id, prefer_local: h.prefer_local, prefer_points: h.prefer_points,
    reduce_waste: h.reduce_waste, kid_friendly: h.kid_friendly, healthy: h.healthy, large_text: h.large_text,
    print_friendly: h.print_friendly,
  })

  const go = (i) => { setDir(i >= step ? 1 : -1); setStep(i) }
  const next = async () => {
    setErr(null)
    const a = new Set(answered); a.add(step); setAnswered(a)
    if (step < STEPS.length - 1) return go(step + 1)
    setBusy(true)
    try {
      await api('/household', { method: 'PUT', body: { ...payload(), completed_onboarding: true } })
      const plan = await api('/plans/generate', { method: 'POST', body: { keep_locked: false } })
      await refresh()
      setReveal(plan)
      window.scrollTo({ top: 0 })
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

  const summary = (i) => {
    switch (STEPS[i].key) {
      case 'table': return t(h.adults !== 1 ? '{n} adults' : '{n} adult', { n: h.adults }) + (h.kids ? ', ' + t(h.kids !== 1 ? '{n} kids' : '{n} kid', { n: h.kids }) : '')
      case 'budget': return `${money0(h.budget_weekly)} ${t('a week')}`
      case 'value': return t({ save_max: 'Save the most', balanced: 'Balanced', quality: 'Quality first' }[h.price_sensitivity])
      case 'allergies': return h.allergens.length ? h.allergens.map((a) => t(ALLERGEN_LABELS[a])).join(', ') : t('None')
      case 'diets': return h.diets.length ? h.diets.map((d) => t(DIET_LABELS[d])).join(', ') : t('Everything')
      case 'taste': return h.cuisines.length ? h.cuisines.map((c) => t(CUISINE_LABELS[c])).join(', ') : t('Open to anything')
      case 'kitchen': return t('Up to {n} min', { n: h.max_cook_min }) + ', ' + t(label(h.skill)).toLowerCase()
      case 'rhythm': return [h.plan_breakfast && t('{n} breakfasts', { n: h.breakfasts_per_week }), h.plan_lunch && t('{n} lunches', { n: h.lunches_per_week }), t('{n} dinners', { n: h.dinners_per_week }), h.plan_snacks && t('{n} snacks', { n: h.snacks_per_week })].filter(Boolean).join(', ')
      case 'store': return store ? store.name.replace(' (Demo)', '') : t('Not chosen')
      case 'priorities': return [h.prefer_local && t('local'), h.prefer_points && t('Scene+'), h.reduce_waste && t('less waste'), h.kid_friendly && t('kids'), h.healthy && t('healthier')].filter(Boolean).join(', ') || t('Balanced')
      default: return ''
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-8 [overflow-anchor:none]">
      {/* progress rule */}
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{tx('Question {n} of {m}', { n: <b className="text-ink num">{step + 1}</b>, m: STEPS.length })}</span>
        <span className="font-serif italic">{t(S.side)}</span>
      </div>
      <QuestionProgress total={STEPS.length} step={step} answered={answered} onGo={go} />

      <StepSlide step={step} dir={dir}>
        <div className="kicker">{t(S.kicker)}</div>
        <h1 ref={headingRef} tabIndex={-1} className="display mt-3 text-3xl outline-none sm:text-[2.7rem]">{t(S.title)}</h1>
        <p className="mt-3 text-lg text-muted">{t(S.sub)}</p>

        <div className="mt-8">
          {S.key === 'table' && (
            <div className="card-flat px-6">
              <Counter label={t("Adults & teens")} hint={t("13 and up")} value={h.adults} min={1} onChange={(v) => set({ adults: v })} />
              <Counter label={t("Kids")} hint={t("Under 13, smaller portions")} value={h.kids} onChange={(v) => set({ kids: v, kid_friendly: v > 0 ? true : h.kid_friendly })} />
            </div>
          )}

          {S.key === 'budget' && (
            <div className="card-flat p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-serif text-6xl font-semibold num leading-none"><RollingNumber value={h.budget_weekly} /><span className="ml-2 text-2xl text-muted font-normal">{t("a week")}</span></div>
                  <div className="mt-2 text-muted">{t('About {x} a plate', { x: money(perPlate) })} · <AnimatePresence mode="wait" initial={false}><motion.span key={tierIdx} className="inline-block font-semibold text-ink" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>{t(TIERS[tierIdx].label)}</motion.span></AnimatePresence></div>
                </div>
              </div>
              <input type="range" min={30} max={400} step={5} value={h.budget_weekly} onChange={(e) => set({ budget_weekly: +e.target.value })}
                aria-label={t("Weekly budget")} className="mt-8 w-full accent-[var(--primary)]" />
              <div className="relative mt-2 h-6 text-sm" aria-label={t("Budget levels")}>
                {TIERS.map((tier, i) => {
                  const dollars = Math.min(400, Math.max(30, Math.round(tier.perPlate * eaters(h) * mealUnits(h) / 5) * 5))
                  const pos = ((dollars - 30) / 370) * 100
                  const shift = pos < 6 ? '' : pos > 94 ? '-translate-x-full' : '-translate-x-1/2'
                  return (
                    <button key={tier.id} onClick={() => set({ budget_weekly: dollars })} style={{ left: `${pos}%` }}
                      className={`link-underline absolute whitespace-nowrap ${shift} ${i === tierIdx ? 'font-semibold text-primary' : 'text-muted hover:text-ink'}`}
                      aria-current={i === tierIdx ? 'true' : undefined} title={`${t(tier.label)}: $${dollars}`}>
                      {t(tier.label)}
                    </button>
                  )
                })}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={tierIdx} className="mt-6 border-l-2 border-accent pl-4 font-serif italic text-lg"
                  initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.22 }}>{t(TIERS[tierIdx].blurb)}</motion.p>
              </AnimatePresence>
              <div className="mt-8 rule pt-6">
                <div className="font-semibold mb-3">{t("How firm is that number?")}</div>
                <Options value={String(h.budget_flex_pct)} onChange={(v) => set({ budget_flex_pct: +v })} options={[
                  { id: '0', label: 'Firm', d: 'Never go over.' }, { id: '5', label: 'A little give', d: 'Up to 5% over for a great deal.' },
                  { id: '10', label: 'Flexible', d: 'Up to 10% over.' }]} />
              </div>
            </div>
          )}

          {S.key === 'value' && (
            <Options value={h.price_sensitivity} onChange={(v) => set({ price_sensitivity: v })} options={[
              { id: 'save_max', label: 'Save the most', d: 'Chase every deal and markdown, and stretch every pack.' },
              { id: 'balanced', label: 'Balanced', d: 'Good deals and good variety, without settling on dinner.' },
              { id: 'quality', label: 'Quality first', d: 'Fresh, local and favourite cuisines lead. Deals help.' }]} />
          )}

          {S.key === 'allergies' && (
            <div className="space-y-6">
              <Pick tone="danger" options={meta.allergens} selected={h.allergens} labels={ALLERGEN_LABELS} onToggle={(v) => toggleIn('allergens', v)} />
              <button onClick={() => set({ allergens: [] })} aria-pressed={!h.allergens.length}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 font-medium ${!h.allergens.length ? 'border-primary bg-primary-soft text-primary' : 'border-line-strong'}`}>
                {!h.allergens.length && <Check className="size-4" />}No allergies at home
              </button>
              <p className="border-l-2 border-primary pl-4 text-sm text-muted leading-relaxed">{t("Allergen tags come from product data checked by a person on the nutrition team. Products still waiting for review are left out of your plan entirely. Always read the label too.")}</p>
            </div>
          )}

          {S.key === 'diets' && <Pick options={meta.diets} selected={h.diets} labels={DIET_LABELS} onToggle={(v) => toggleIn('diets', v)} />}

          {S.key === 'taste' && (
            <div className="space-y-8">
              <Pick options={meta.cuisines} selected={h.cuisines} labels={CUISINE_LABELS} onToggle={(v) => toggleIn('cuisines', v)} />
              <LeaveOutPicker value={h.dislikes} onChange={(v) => set({ dislikes: v })} catalog={meta.pantry_catalog || []} />
            </div>
          )}

          {S.key === 'kitchen' && (
            <div className="space-y-8">
              <div className="flex flex-wrap gap-2.5">
                {[20, 30, 45, 60, 90].map((m) => (
                  <button key={m} onClick={() => set({ max_cook_min: m })} aria-pressed={h.max_cook_min === m}
                    className={`rounded-lg border px-5 py-3 transition ${h.max_cook_min === m ? 'border-primary bg-primary-soft text-primary ring-1 ring-primary' : 'border-line-strong hover:border-ink'}`}>
                    <span className="font-serif text-2xl font-semibold num">{m}</span><span className="ml-1 text-sm">{m === 90 ? 'min+' : 'min'}</span>
                  </button>
                ))}
              </div>
              <Options value={h.skill} onChange={(v) => set({ skill: v })} options={[
                { id: 'beginner', label: 'Keep it simple', d: 'Easy recipes only.' },
                { id: 'comfortable', label: 'Comfortable', d: 'Happy with a roast or a curry.' },
                { id: 'confident', label: 'Confident', d: 'Bring on anything.' }]} />
            </div>
          )}

          {S.key === 'rhythm' && (
            <div className="space-y-8">
              <div className="card-flat divide-y divide-line px-5">
                {[
                  ['breakfast', Coffee, t('Breakfasts'), t('Two ideas that rotate through the week.'), h.plan_breakfast ? h.breakfasts_per_week : 0, 0,
                    (n) => set({ breakfasts_per_week: n, plan_breakfast: n > 0 })],
                  ['lunch', Sandwich, t('Lunches'), t('Packable, for school and work.'), h.plan_lunch ? h.lunches_per_week : 0, 0,
                    (n) => set({ lunches_per_week: n, plan_lunch: n > 0, lunch_leftovers: n > 0 ? false : h.lunch_leftovers })],
                  ['dinner', UtensilsCrossed, t('Dinners'), t('The main event, planned around the deals.'), h.dinners_per_week, 3,
                    (n) => set({ dinners_per_week: n })],
                  ['snack', Cookie, t('Snacks'), t('After school and in between.'), h.plan_snacks ? h.snacks_per_week : 0, 0,
                    (n) => set({ snacks_per_week: n, plan_snacks: n > 0 })],
                ].map(([key, Icon, name, hint, value, min, onSet]) => (
                  <MealCount key={key} icon={Icon} name={name} hint={hint} value={value} min={min} onChange={onSet} />
                ))}
              </div>
              <p className="-mt-4 text-sm text-muted">{t('Each comes out of the same weekly budget. Set any to 0 to skip it.')}</p>
              {!h.plan_lunch && <Toggle checked={h.lunch_leftovers} onChange={(v) => set({ lunch_leftovers: v })} label={t("Cook extra dinner for tomorrow's lunch")} hint={t('Portions grow by half.')} />}
              <div>
                <div className="font-serif text-xl font-semibold">{t("Already in the cupboard?")}</div>
                <div className="text-sm text-muted mb-3">{t("We won't put these on your list.")}</div>
                <Pick options={meta.pantry_staples} selected={h.pantry} onToggle={(v) => toggleIn('pantry', v)} />
                {meta.pantry_catalog && <PantryPicker catalog={meta.pantry_catalog} selected={h.pantry} hide={meta.pantry_staples} onToggle={(v) => toggleIn('pantry', v)} />}
              </div>
            </div>
          )}

          {S.key === 'store' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <select value={h.city_id || ''} onChange={(e) => set({ city_id: +e.target.value, store_id: cities.find((c) => c.id === +e.target.value)?.stores[0]?.id })}
                  aria-label={t("City")} className="h-11 rounded-lg border border-line-strong bg-surface px-3 font-semibold">
                  <option value="" disabled>{t("Choose your city…")}</option>
                  {cities.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.province}</option>)}
                </select>
                <Button variant="ghost" onClick={locate} busy={locating}><LocateFixed className="size-4" /> {t("Use my location")}</Button>
              </div>
              <MapView className="h-72" maxZoom={12} showLabels={!!h.city_id}
                markers={(h.city_id ? cities.find((c) => c.id === h.city_id)?.stores || [] : allStores).map((s, i) => ({
                  id: s.id, lat: s.lat, lng: s.lng, n: h.city_id ? i + 1 : '', tone: s.id === h.store_id ? 'accent' : '',
                  label: s.name.replace(' (Demo)', ''), tooltip: s.name, onClick: () => set({ store_id: s.id, city_id: s.city_id }),
                }))} />
              <div className="grid gap-2 sm:grid-cols-2">
                {(h.city_id ? cities.find((c) => c.id === h.city_id)?.stores || [] : []).map((s) => (
                  <button key={s.id} onClick={() => set({ store_id: s.id })} aria-pressed={h.store_id === s.id}
                    className={`rounded-lg border p-4 text-left transition ${h.store_id === s.id ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line-strong hover:border-ink'}`}>
                    <div className="font-semibold">{s.name.replace(' (Demo)', '')}</div><div className="text-sm text-muted">{s.banner} · open {s.hours}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {S.key === 'priorities' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle icon={Leaf} checked={h.prefer_local} onChange={(v) => set({ prefer_local: v })} label={t("Buy Atlantic local")} hint={t("Favour PEI, Nova Scotia and New Brunswick growers and makers.")} />
              <Toggle icon={Star} checked={h.prefer_points} onChange={(v) => set({ prefer_points: v })} label={t("Earn Scene+ points")} hint={t("Lean into bonus-point offers.")} />
              <Toggle icon={Recycle} checked={h.reduce_waste} onChange={(v) => set({ reduce_waste: v })} label={t("Waste less food")} hint={t("Reuse ingredients across the week.")} />
              <Toggle icon={Baby} checked={h.kid_friendly} onChange={(v) => set({ kid_friendly: v })} label={t("Kid-approved")} hint={t("Dinners kids will actually eat.")} />
              <Toggle icon={Salad} checked={h.healthy} onChange={(v) => set({ healthy: v })} label={t("Healthier picks")} hint={t("More veg, lean protein, whole grains.")} />
              <Toggle icon={Type} checked={h.large_text} onChange={(v) => set({ large_text: v })} label={t("Larger text")} hint={t("Bigger type across the site.")} />
              <Toggle icon={Printer} checked={h.print_friendly} onChange={(v) => set({ print_friendly: v })} label={t("I'll print my list")} hint={t("We'll lead with the printable version.")} />
            </div>
          )}
        </div>
        {err && <div className="mt-6"><ErrorBox error={err} /></div>}
      </StepSlide>

      <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
        <button disabled={step === 0} onClick={() => go(step - 1)} className="inline-flex items-center gap-2 font-semibold text-muted hover:text-ink disabled:opacity-30">
          <ArrowLeft className="size-4" /> {t("Back")}</button>
        <Button size="lg" variant={step === STEPS.length - 1 ? 'accent' : 'primary'} onClick={next} busy={busy} disabled={!canNext} className="min-w-44">
          {step === STEPS.length - 1 ? (busy ? 'Planning your week…' : 'Plan my week') : <>{t("Continue")} <ArrowRight className="size-4" /></>}
        </Button>
      </div>

      {/* receipt-style summary of answers so far */}
      <details className="mt-12 card-flat" open={answered.size > 0}>
        <summary className="flex cursor-pointer items-center justify-between px-5 py-4">
          <span className="font-serif text-lg font-semibold">{t("Your table so far")}</span>
          <span className="text-sm text-muted">{t('{n} of {m} answered', { n: answered.size, m: STEPS.length })}</span>
        </summary>
        <div className="px-5 pt-2"><TableSketch h={h} store={store} answered={answered} /></div>
        <dl className="receipt px-5 pb-4">
          {STEPS.map((s, i) => (
            <div key={s.key} className="rule-dashed flex items-baseline justify-between gap-4 py-2 text-sm">
              <dt className="text-muted">{t(s.side)}{s.required && !answered.has(i) && <span className="text-accent"> *</span>}</dt>
              <dd className="flex items-baseline gap-3 text-right">
                <span className={answered.has(i) || i === step ? 'text-ink' : 'text-muted'}>{answered.has(i) || i === step ? summary(i) : '·'}</span>
                <button onClick={() => go(i)} className="text-primary underline-offset-2 hover:underline">{answered.has(i) ? t('Edit') : t('Go')}</button>
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  )
}

/** Editorial "your week is ready" page: the menu board arrives dish by dish. */
function Reveal({ plan, onShow }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <div className="anim-page text-center">
        <div className="kicker justify-center">{t("Your week is ready")}</div>
        <h1 className="display mt-4 text-4xl sm:text-6xl">{t('Your week: {cost}.', { cost: money(plan.total_cost) })}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
          {plan.over_budget
            ? t("Planned from this week's deals at {store}. You save {saved}, but the week runs a little over budget; we'll show you where.", { store: plan.store.name.replace(' (Demo)', ''), saved: money(plan.savings) })
            : t("Planned from this week's deals at {store}. You save {saved} and keep {left} of your budget.", { store: plan.store.name.replace(' (Demo)', ''), saved: money(plan.savings), left: money(plan.budget - plan.total_cost) })}
        </p>
        <p className="mt-2 font-serif italic text-accent">{t("Your shopping profile: {name}.", { name: t(plan.household.personality.name) })}</p>
      </div>
      <DealOut className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {plan.meals.map((m, i) => (
          <DealCard key={m.day} i={i}>
            <FoodImg k={m.recipe.key} protein={m.recipe.protein} alt={m.recipe.title} className="aspect-[4/5]" rounded="rounded-xl" />
            <div className="mt-3 font-serif italic text-accent">{m.day_name}</div>
            <div className="font-serif text-lg font-semibold leading-snug">{m.recipe.title}</div>
            <div className="mt-1 text-sm text-muted num">{money(m.cost)} · {m.recipe.cook_min} min</div>
          </DealCard>
        ))}
      </DealOut>
      <div className="mt-12 flex justify-center">
        <Button size="lg" variant="accent" onClick={onShow}>{t("Open my week")} <ArrowRight className="size-4" /></Button>
      </div>
    </div>
  )
}
