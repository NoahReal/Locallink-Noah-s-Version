import { ArrowRight, CalendarDays, Clock, ListChecks, Lock, LockOpen, Pencil, Printer, RefreshCw, Repeat2, ShieldCheck, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { BrandChip, Button, Card, Chip, DealChip, Empty, ErrorBox, OriginChip, Reason, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp, useLoad } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, label, money, weekDates } from '../../lib/format'

const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']

export default function Plan() {
  const nav = useNavigate()
  const { me } = useApp()
  const { data: plan, loading, error, setData, reload } = useLoad(() => api('/plans/current'), [])
  const [day, setDay] = useState(0)
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    if (!plan) return
    setSummary(plan.ai_summary ? { text: plan.ai_summary, source: plan.summary_source } : null)
    if (!plan.ai_summary) api(`/plans/${plan.id}/summary`, { method: 'POST' }).then(setSummary).catch(() => {})
  }, [plan?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (key, fn) => {
    setBusy(key); setErr(null)
    try { const d = await fn(); if (d?.meals) setData(d) } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (loading) return <Spinner label="Setting the table…" />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!plan) {
    return (
      <Card className="mx-auto max-w-xl">
        <Empty icon={CalendarDays} title="No plan yet this week">
          Answer ten short questions and we'll plan your week from this week's deals.
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="accent" onClick={() => nav('/setup')}>Start</Button>
            <Button variant="ghost" busy={busy === 'gen'} onClick={() => act('gen', () => api('/plans/generate', { method: 'POST', body: {} }))}>Use my saved answers</Button>
          </div>
        </Empty>
      </Card>
    )
  }

  const dates = weekDates(plan.week_start)
  const meal = plan.meals.find((m) => m.day === day) || plan.meals[0]
  const pct = Math.min(100, (plan.total_cost / plan.budget) * 100)
  const left = plan.budget - plan.total_cost

  return (
    <div>
      <Hub />
      {me?.guest && (
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
          <span>You're looking around as a guest: <b>a Halifax family of four with a peanut allergy</b>.</span>
          <Link to="/setup" className="font-semibold text-primary underline underline-offset-4">Make it yours in 10 questions</Link>
        </div>
      )}
      {/* masthead */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <div className="kicker">Week of {dates[0]} · {plan.store.name.replace(' (Demo)', '')}</div>
          <h1 className="display mt-3 text-4xl sm:text-5xl">{WORDS[plan.meals.length] || plan.meals.length} dinners, {money(plan.total_cost)}.</h1>
          <p className="mt-3 text-lg text-muted">
            You save <b className="text-ok">{money(plan.savings)}</b> on this week's deals
            {plan.over_budget ? <> and run <b className="text-danger">{money(-left)}</b> over budget.</> : <> with <b className="text-ink">{money(left)}</b> of your budget to spare.</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <Link to="/list" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-surface hover:bg-primary-strong"><ListChecks className="size-4" />Shopping list</Link>
          <Button variant="ghost" busy={busy === 'regen'} onClick={() => act('regen', () => api('/plans/generate', { method: 'POST', body: { keep_locked: true } }))}><RefreshCw className="size-4" />Re-plan</Button>
          <Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" />Print</Button>
        </div>
      </header>
      <ErrorBox error={err} />

      {/* menu board */}
      <ol role="tablist" aria-label="Dinners this week" className="stagger mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 no-print">
        {plan.meals.map((m) => {
          const on = m.day === meal.day
          return (
            <li key={m.day}>
              <button role="tab" aria-selected={on} onClick={() => setDay(m.day)} className={`group block w-full text-left rounded-xl p-2 -m-2 transition ${on ? 'bg-surface ring-1 ring-line-strong shadow-sm' : 'hover:bg-surface/60'}`}>
                <FoodImg k={m.recipe.key} protein={m.recipe.protein} alt="" className="zoom-img aspect-[4/3]" rounded="rounded-lg">
                  {m.locked && <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-surface/90 text-primary"><Lock className="size-3.5" /></span>}
                </FoodImg>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <span className={`font-serif italic ${on ? 'text-accent' : 'text-muted'}`}>{m.day_name} {dates[m.day].split(' ')[1]}</span>
                  <span className="text-sm text-muted num">{money(m.cost)}</span>
                </div>
                <div className={`font-serif font-semibold leading-snug ${on ? '' : 'text-ink/85'}`}>{m.recipe.title}</div>
                {on && <span className="mt-2 block h-0.5 w-10 rounded bg-accent anim-draw" />}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        {/* dinner detail */}
        <article key={meal.day} className="anim-step min-w-0">
          <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:items-start">
            <FoodImg k={meal.recipe.key} protein={meal.recipe.protein} alt={meal.recipe.title} className="aspect-[4/3]" rounded="rounded-xl" />
            <div>
              <div className="kicker">{meal.day_name}, {dates[meal.day]}</div>
              <h2 className="display mt-2 text-3xl">{meal.recipe.title}</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip>{CUISINE_LABELS[meal.recipe.cuisine] || label(meal.recipe.cuisine)}</Chip>
                <Chip><Clock className="size-3" />{meal.recipe.cook_min} min</Chip>
                <Chip>{money(meal.cost)}</Chip>
                {[...new Set(meal.ingredients.map((i) => i.deal_type).filter(Boolean))].map((t) => <DealChip key={t} type={t} />)}
              </div>
              <div className="mt-5 border-l-2 border-accent pl-4">
                <div className="font-serif italic text-accent">Why this dinner</div>
                <ul className="mt-2 space-y-1.5">{meal.reasons.map((r, i) => <Reason key={i} r={r} compact />)}</ul>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 no-print">
                <Button size="sm" variant={meal.locked ? 'soft' : 'ghost'} busy={busy === 'lock'}
                  onClick={() => act('lock', () => api(`/plans/${plan.id}/meals/${meal.day}`, { method: 'PATCH', body: { locked: !meal.locked } }))}>
                  {meal.locked ? <><Lock className="size-4" />Kept</> : <><LockOpen className="size-4" />Keep this one</>}
                </Button>
                <Button size="sm" variant="ghost" busy={busy === 'swap'} disabled={meal.locked}
                  onClick={() => act('swap', () => api(`/plans/${plan.id}/meals/${meal.day}/swap`, { method: 'POST' }))}>
                  <Repeat2 className="size-4" />Something else
                </Button>
                <Link to={`/recipe/${meal.recipe.id}`} className="inline-flex h-8 items-center gap-1 px-2 text-sm font-semibold text-primary hover:underline underline-offset-4">Full recipe <ArrowRight className="size-3.5" /></Link>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-10 md:grid-cols-2">
            <section>
              <h3 className="font-serif text-xl font-semibold">Ingredients</h3>
              <p className="text-sm text-muted">For {plan.household.adults + plan.household.kids}, plus salt, pepper and oil</p>
              <ul className="mt-3">
                {meal.ingredients.map((i) => (
                  <li key={i.product_id} className="rule-dashed flex items-center gap-3 py-2.5">
                    <FoodImg kind="products" k={i.key} category={i.category} group={i.swap_group || i.group} className="size-10 shrink-0" rounded="rounded-md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.95rem] font-medium leading-snug">{i.name}</div>
                      <div className="text-xs text-muted">{i.in_pantry ? 'From your pantry' : i.swapped_from ? `Safe swap for ${i.swapped_from}` : i.pack_label}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      {i.price != null && <span className="text-sm font-semibold num">{money(i.price)}</span>}
                      {i.deal_type ? <DealChip type={i.deal_type} /> : i.brand ? <BrandChip brand={i.brand} /> : <OriginChip origin={i.origin} />}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="font-serif text-xl font-semibold">Method</h3>
              <ol className="mt-3 space-y-4">
                {meal.recipe.steps.map((s, i) => (
                  <li key={i} className="flex gap-4"><span className="font-serif text-2xl font-semibold leading-none text-accent num">{i + 1}</span><span className="leading-relaxed">{s}</span></li>
                ))}
              </ol>
            </section>
          </div>
        </article>

        {/* receipt + note */}
        <aside className="space-y-6 lg:sticky lg:top-24 self-start">
          <div className="card-flat receipt p-5">
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-lg font-semibold">This week</span>
              <span className="text-sm text-muted">{plan.household.personality.name}</span>
            </div>
            <dl className="mt-3 text-sm">
              {[['Dinners', plan.meals.length], ['Items to buy', plan.list_count], ['Atlantic local items', plan.local_count]].map(([k, v]) => (
                <div key={k} className="rule-dashed flex justify-between py-2"><dt className="text-muted">{k}</dt><dd className="num">{v}</dd></div>
              ))}
              <div className="rule-dashed flex justify-between py-2"><dt className="text-muted">Regular price</dt><dd className="num line-through text-muted">{money(plan.regular_cost)}</dd></div>
              <div className="rule-dashed flex justify-between py-2"><dt className="text-muted">Deals saved</dt><dd className="num text-ok">-{money(plan.savings)}</dd></div>
              <div className="flex justify-between border-t-2 border-ink pt-2.5 text-base font-semibold"><dt>Total</dt><dd className="num">{money(plan.total_cost)}</dd></div>
              <div className="flex justify-between py-1 text-muted"><dt className="flex items-center gap-1"><Star className="size-3.5 text-gold" />Scene+ points (est.)</dt><dd className="num">{plan.est_points.toLocaleString()}</dd></div>
            </dl>
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted"><span>Budget used</span><span className="num">{money(plan.total_cost)} / {money(plan.budget)}</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line overflow-hidden"><div className={`h-full rounded-full transition-[width] duration-700 ease-out ${plan.over_budget ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${pct}%` }} /></div>
            </div>
            <Link to="/setup" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary no-print"><Pencil className="size-3.5" />Change my answers</Link>
          </div>

          <figure className="border-l-2 border-primary pl-5">
            <div className="flex items-center justify-between">
              <figcaption className="font-serif italic text-accent">The week at a glance</figcaption>
              {summary?.source === 'ai' && <Chip className="bg-primary-soft text-primary">Written by AI</Chip>}
            </div>
            {summary ? (
              <blockquote className="anim-fade mt-2 space-y-3 font-serif text-[1.05rem] leading-relaxed">
                {summary.text.split('\n').map((t, i) => <p key={i} className={t.startsWith('Tip:') ? 'font-sans text-sm text-muted not-italic' : ''}>{t}</p>)}
              </blockquote>
            ) : <p className="mt-2 text-sm text-muted font-serif italic">Writing your note…</p>}
            {summary?.source === 'ai' && <p className="mt-2 text-xs text-muted">Written from this plan's facts only. Prices and allergy checks come from the planner.</p>}
          </figure>

          <div className="flex gap-3 text-sm">
            <ShieldCheck className="size-5 shrink-0 text-ok" />
            <p className="text-muted">
              {plan.household.allergens.length
                ? <>Every ingredient was checked against <b className="text-ink">{plan.household.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}</b> using human-verified product data.</>
                : 'No allergies on file. You can add them any time in your answers.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
