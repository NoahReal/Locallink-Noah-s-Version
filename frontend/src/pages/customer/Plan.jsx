import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, ListChecks, Lock, LockOpen, MapPin, Pencil, Printer,
  RefreshCw, Repeat2, ShieldCheck, Sparkles, Star, Users, Wallet,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import MapView from '../../components/MapView'
import { Button, Card, Chip, DealChip, Empty, ErrorBox, OriginChip, Reason, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, label, money, money0, weekDates } from '../../lib/format'

export default function Plan() {
  const nav = useNavigate()
  const { data: plan, loading, error, setData, reload } = useLoad(() => api('/plans/current'), [])
  const [day, setDay] = useState(0)
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [summary, setSummary] = useState(null)
  const [showSteps, setShowSteps] = useState(false)
  const tabs = useRef(null)

  useEffect(() => {
    if (!plan) return
    setSummary(plan.ai_summary ? { text: plan.ai_summary, source: plan.summary_source } : null)
    if (!plan.ai_summary) {
      api(`/plans/${plan.id}/summary`, { method: 'POST' }).then(setSummary).catch(() => {})
    }
  }, [plan?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (key, fn) => {
    setBusy(key); setErr(null)
    try { const d = await fn(); if (d?.meals) setData(d) } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (loading) return <Spinner label="Loading your week…" />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!plan) {
    return (
      <Card className="max-w-xl mx-auto">
        <Empty icon={CalendarDays} title="No plan yet this week">
          Answer the 10 setup questions and we'll build your week from this week's deals.
          <div className="mt-5 flex justify-center gap-2">
            <Button onClick={() => nav('/setup')}>Start setup</Button>
            <Button variant="ghost" busy={busy === 'gen'} onClick={() => act('gen', () => api('/plans/generate', { method: 'POST', body: {} }))}>Build with saved answers</Button>
          </div>
        </Empty>
      </Card>
    )
  }

  const dates = weekDates(plan.week_start)
  const meal = plan.meals.find((m) => m.day === day) || plan.meals[0]
  const pct = Math.min(100, (plan.total_cost / plan.budget) * 100)
  const dealCount = plan.meals.reduce((a, m) => a + m.ingredients.filter((i) => i.deal_type).length, 0)
  const scroll = (dx) => tabs.current?.scrollBy({ left: dx, behavior: 'smooth' })

  return (
    <div>
      {/* DAY TABS */}
      <div className="flex items-center gap-2 mb-6 no-print">
        <button aria-label="Earlier days" onClick={() => scroll(-300)} className="hidden sm:grid size-9 shrink-0 place-items-center rounded-full border border-line"><ChevronLeft className="size-4" /></button>
        <div ref={tabs} role="tablist" aria-label="Days" className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {plan.meals.map((m) => (
            <button key={m.day} role="tab" aria-selected={m.day === meal.day} onClick={() => { setDay(m.day); setShowSteps(false) }}
              className={`flex min-w-[200px] sm:min-w-[220px] shrink-0 items-center gap-3 rounded-xl border-2 p-2 pr-4 text-left transition ${m.day === meal.day ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2'}`}>
              <FoodImg k={m.recipe.key} protein={m.recipe.protein} className="size-12 shrink-0" rounded="rounded-lg" />
              <span className="min-w-0">
                <span className="block text-xs font-bold text-primary">{m.day_name.slice(0, 3)} · {dates[m.day]} {m.locked && <Lock className="inline size-3 -mt-0.5" />}</span>
                <span className="block truncate text-sm font-semibold">{m.recipe.title}</span>
              </span>
            </button>
          ))}
        </div>
        <button aria-label="Later days" onClick={() => scroll(300)} className="hidden sm:grid size-9 shrink-0 place-items-center rounded-full border border-line"><ChevronRight className="size-4" /></button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* MEAL DETAIL */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Chip className="bg-primary-soft text-primary"><MapPin className="size-3" />{plan.store.city}</Chip>
            <h1 className="text-xl sm:text-2xl font-extrabold">Week of {dates[0]}</h1>
            <Chip>{plan.meals.length} dinners</Chip>
            <Chip className="bg-primary-soft text-primary">{dealCount} deal ingredients</Chip>
            {plan.local_count > 0 && <OriginChip origin="local_atlantic" />}
          </div>
          <ErrorBox error={err} />

          <Card key={meal.day} className="anim-step overflow-hidden mt-3">
            <div className="grid sm:grid-cols-[280px_1fr]">
              <FoodImg k={meal.recipe.key} protein={meal.recipe.protein} alt={meal.recipe.title} className="h-56 sm:h-full min-h-56" rounded="">
                <span className="absolute left-3 top-3 grid size-8 place-items-center rounded-full bg-primary text-white font-bold">{meal.day + 1}</span>
              </FoodImg>
              <div className="p-5">
                <div className="flex flex-wrap gap-1.5">
                  <Chip>{CUISINE_LABELS[meal.recipe.cuisine] || label(meal.recipe.cuisine)}</Chip>
                  <Chip><Clock className="size-3" />{meal.recipe.cook_min} min</Chip>
                  <Chip><Wallet className="size-3" />{money(meal.cost)}</Chip>
                  {meal.recipe.kid_friendly && <Chip>Kid-friendly</Chip>}
                  {[...new Set(meal.ingredients.map((i) => i.deal_type).filter(Boolean))].map((t) => <DealChip key={t} type={t} />)}
                </div>
                <div className="mt-2 text-sm font-bold text-primary">{meal.day_name} · {dates[meal.day]}</div>
                <h2 className="text-2xl font-extrabold mt-0.5">{meal.recipe.title}</h2>
                <div className="mt-4 rounded-xl bg-primary-soft/60 border border-primary/20 p-4">
                  <div className="flex items-center gap-1.5 font-bold text-primary text-sm mb-2"><Sparkles className="size-4" /> For you</div>
                  <ul className="space-y-1.5">{meal.reasons.map((r, i) => <Reason key={i} r={r} compact />)}</ul>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 no-print">
                  <Button size="sm" variant={meal.locked ? 'soft' : 'ghost'} busy={busy === 'lock'}
                    onClick={() => act('lock', () => api(`/plans/${plan.id}/meals/${meal.day}`, { method: 'PATCH', body: { locked: !meal.locked } }))}>
                    {meal.locked ? <><Lock className="size-4" />Locked</> : <><LockOpen className="size-4" />Keep this one</>}
                  </Button>
                  <Button size="sm" variant="ghost" busy={busy === 'swap'} disabled={meal.locked}
                    onClick={() => act('swap', () => api(`/plans/${plan.id}/meals/${meal.day}/swap`, { method: 'POST' }))}>
                    <Repeat2 className="size-4" />Swap this dinner
                  </Button>
                  <Link to={`/recipe/${meal.recipe.id}`} className="inline-flex h-8 items-center rounded-full px-3 text-sm font-semibold text-primary hover:bg-surface-2">Full recipe</Link>
                </div>
              </div>
            </div>
            <div className="border-t border-line p-5">
              <h3 className="font-bold mb-3">Ingredients for {plan.household.adults + plan.household.kids} <span className="text-muted font-normal text-sm">(plus salt, pepper and oil)</span></h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {meal.ingredients.map((i) => (
                  <li key={i.product_id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
                    <FoodImg kind="products" k={i.key} category={i.category} className="size-11 shrink-0" rounded="rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm truncate">{i.name}</div>
                      <div className="text-xs text-muted">
                        {i.in_pantry ? 'From your pantry' : i.swapped_from ? `Safe swap for ${i.swapped_from}` : i.pack_label}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      {i.price != null && <div className="text-sm font-bold num">{money(i.price)}</div>}
                      {i.deal_type ? <DealChip type={i.deal_type} /> : i.origin === 'local_atlantic' ? <OriginChip origin={i.origin} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
              <button onClick={() => setShowSteps(!showSteps)} aria-expanded={showSteps} className="mt-4 flex items-center gap-1 font-semibold text-primary">
                <ChevronDown className={`size-4 transition ${showSteps ? 'rotate-180' : ''}`} /> {showSteps ? 'Hide' : 'Show'} the steps
              </button>
              {showSteps && (
                <ol className="mt-3 space-y-2">
                  {meal.recipe.steps.map((s, i) => (
                    <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span><span>{s}</span></li>
                  ))}
                </ol>
              )}
            </div>
          </Card>

          {/* week overview */}
          <h3 className="mt-8 mb-3 font-bold text-lg">The whole week</h3>
          <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {plan.meals.map((m) => (
              <button key={m.day} onClick={() => { setDay(m.day); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="card lift flex gap-3 p-3 text-left hover:border-primary">
                <FoodImg k={m.recipe.key} protein={m.recipe.protein} className="size-16 shrink-0" rounded="rounded-lg" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-primary">{m.day_name} {m.locked && <Lock className="inline size-3 -mt-0.5" />}</div>
                  <div className="font-semibold leading-tight">{m.recipe.title}</div>
                  <div className="text-sm text-muted mt-0.5">{money(m.cost)} · {m.recipe.cook_min} min</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-4 lg:sticky lg:top-20 self-start">
          <Card className="p-5">
            <div className="eyebrow">Your week</div>
            <div className="mt-1 font-bold text-lg">{plan.store.name.replace(' (Demo)', '')}</div>
            <div className="text-sm text-muted">{plan.household.personality.name}</div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-surface-2 p-3"><div className="text-2xl font-extrabold num">{plan.meals.length}</div><div className="text-xs text-muted">Dinners</div></div>
              <div className="rounded-xl bg-surface-2 p-3"><div className="text-2xl font-extrabold num">{plan.list_count}</div><div className="text-xs text-muted">Items to buy</div></div>
              <div className="rounded-xl bg-surface-2 p-3"><div className="text-2xl font-extrabold num text-ok">{money0(plan.savings)}</div><div className="text-xs text-muted">Saved on deals</div></div>
              <div className="rounded-xl bg-surface-2 p-3"><div className="flex items-center gap-1 text-2xl font-extrabold num text-gold"><Star className="size-5" />{plan.est_points.toLocaleString()}</div><div className="text-xs text-muted">Scene+ pts (est.)</div></div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-sm font-semibold"><span>Spend</span><span className="num">{money(plan.total_cost)} of {money0(plan.budget)}</span></div>
              <div className="mt-1.5 h-2.5 rounded-full bg-line overflow-hidden"><div className={`h-full rounded-full transition-[width] duration-700 ease-out ${plan.over_budget ? 'bg-danger' : 'bg-info'}`} style={{ width: `${pct}%` }} /></div>
              {plan.over_budget && <p className="mt-2 text-sm text-danger">This week's deals couldn't quite fit your budget. Try fewer dinners or add pantry staples.</p>}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 no-print">
              <Link to="/list" className="flex flex-col items-center gap-1 rounded-xl border border-line py-2.5 text-xs font-semibold hover:bg-surface-2"><ListChecks className="size-4" />List</Link>
              <button onClick={() => window.print()} className="flex flex-col items-center gap-1 rounded-xl border border-line py-2.5 text-xs font-semibold hover:bg-surface-2"><Printer className="size-4" />Print</button>
              <Link to="/setup" className="flex flex-col items-center gap-1 rounded-xl border border-line py-2.5 text-xs font-semibold hover:bg-surface-2"><Pencil className="size-4" />Edit</Link>
            </div>
            <Button className="mt-3 w-full no-print" variant="primary" busy={busy === 'regen'}
              onClick={() => act('regen', () => api('/plans/generate', { method: 'POST', body: { keep_locked: true } }))}>
              <RefreshCw className="size-4" /> Rebuild (keeps locked meals)
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="eyebrow">Your week at a glance</div>
              {summary && <Chip className={summary.source === 'ai' ? 'bg-primary-soft text-primary' : ''}>{summary.source === 'ai' ? 'AI summary' : 'Summary'}</Chip>}
            </div>
            {summary ? (
              <div className="anim-fade mt-2 space-y-2 leading-relaxed">{summary.text.split('\n').map((t, i) => <p key={i} className={t.startsWith('Tip:') ? 'text-sm rounded-lg bg-surface-2 p-3' : ''}>{t}</p>)}</div>
            ) : <div className="mt-3 text-muted text-sm">Writing your summary…</div>}
            {summary?.source === 'ai' && <p className="mt-3 text-xs text-muted">Written by Claude from your plan's facts only. Prices and allergy checks come from the planner, not the AI.</p>}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-ok" />Safety check</div>
            <p className="mt-1 text-sm text-muted">
              {plan.household.allergens.length
                ? <>Every ingredient was checked against <b className="text-ink">{plan.household.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}</b> using human-verified product data. Unreviewed products are left out.</>
                : 'No allergies on file. You can add them any time in your answers.'}
            </p>
            <div className="mt-2 flex items-center gap-2 text-sm text-muted"><Users className="size-4" />{plan.household.adults} adults{plan.household.kids ? `, ${plan.household.kids} kids` : ''}</div>
          </Card>

          <MapView className="h-48" maxZoom={14} markers={[{ id: 1, lat: plan.store.lat, lng: plan.store.lng, n: '', tone: 'accent', label: plan.store.name.replace(' (Demo)', '') }]} />
        </aside>
      </div>
    </div>
  )
}
