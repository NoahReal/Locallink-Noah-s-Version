import {
  ArrowRight, Ban, CalendarDays, Clock, ListChecks, Lock, LockOpen, Pencil, Printer, RefreshCw, Repeat2, ShieldCheck, Star,
  ThumbsDown, ThumbsUp,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import AnswersStrip from '../../components/AnswersStrip'
import { BrandChip, Button, Card, Chip, DealChip, Empty, ErrorBox, OriginChip, Reason, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp, useLoad } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, DAY_SHORT, label, money, weekDates } from '../../lib/format'
import { t, tx } from '../../lib/i18n'
import { lastDish, TickMoney, toast } from '../../lib/motion'
import { AnimatePresence, motion } from 'motion/react'

const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
export const SLOT_NAMES = { dinner: 'Dinners', breakfast: 'Breakfasts', lunch: 'Lunches', snack: 'Snacks' }

/** Thumbs up / down / never again on a recipe. */
export function Feedback({ recipeId, value, onChange, compact }) {
  const [v, setV] = useState(value)
  const [busy, setBusy] = useState(false)
  const [burst, setBurst] = useState(0)
  useEffect(() => setV(value), [value])
  const send = async (vote, never = false) => {
    const next = never ? 'never' : (vote === 1 && v === 'up') || (vote === -1 && v === 'down') ? null : vote === 1 ? 'up' : 'down'
    setBusy(true)
    try {
      const r = await api(`/recipes/${recipeId}/feedback`, { method: 'POST', body: next === null ? { vote: 0 } : { vote: next === 'up' ? 1 : -1, never } })
      setV(r.feedback); onChange?.(r.feedback)
      if (r.feedback === 'up') { setBurst((b) => b + 1); toast(t('Saved: more like this')) }
      else if (r.feedback === 'down') toast(t('Saved: less often'))
      else if (r.feedback === 'never') toast(t("We won't suggest this again"))
    } finally { setBusy(false) }
  }
  const btn = 'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition disabled:opacity-50'
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('Rate this recipe')}>
      <button disabled={busy} onClick={() => send(1)} aria-pressed={v === 'up'} title={t('More like this')}
        className={`relative ${btn} ${v === 'up' ? 'border-ok bg-ok-soft text-ok' : 'border-line-strong hover:border-ink'}`}>
        <motion.span key={`t${burst}`} className="inline-flex" initial={burst ? { scale: 0.6, rotate: -25 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}><ThumbsUp className="size-4" /></motion.span>
        {!compact && t('More like this')}
        <AnimatePresence>{burst > 0 && v === 'up' && <Burst key={burst} />}</AnimatePresence>
      </button>
      <button disabled={busy} onClick={() => send(-1)} aria-pressed={v === 'down'} title={t('Less often')}
        className={`${btn} ${v === 'down' ? 'border-danger bg-danger-soft text-danger' : 'border-line-strong hover:border-ink'}`}><ThumbsDown className="size-4" />{!compact && t('Less often')}</button>
      {!compact && (
        <button disabled={busy} onClick={() => send(-1, v !== 'never')} aria-pressed={v === 'never'}
          className={`${btn} ${v === 'never' ? 'border-danger bg-danger text-white' : 'border-line-strong text-muted hover:border-ink'}`}><Ban className="size-4" />{v === 'never' ? t('Never again (undo)') : t('Never again')}</button>
      )}
    </div>
  )
}

/** A small celebratory burst of dots from the centre of a button. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
      {[...Array(8)].map((_, i) => {
        const a = (i / 8) * Math.PI * 2
        return (
          <motion.span key={i} className="absolute size-1.5 rounded-full" style={{ background: ['var(--ok)', 'var(--accent)', 'var(--gold)'][i % 3] }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: Math.cos(a) * 26, y: Math.sin(a) * 22, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.55, ease: 'easeOut' }} />
        )
      })}
    </span>
  )
}

export default function Plan() {
  const nav = useNavigate()
  const { me } = useApp()
  const { data: plan, loading, error, setData, reload } = useLoad(() => api('/plans/current'), [])
  const [day, setDay] = useState(0)
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [summary, setSummary] = useState(null)
  const [note, setNote] = useState(null)

  useEffect(() => {
    const onChanged = () => reload()
    window.addEventListener('plan-changed', onChanged)
    return () => window.removeEventListener('plan-changed', onChanged)
  }, [reload])

  useEffect(() => {
    if (!plan) return
    setSummary(plan.ai_summary ? { text: plan.ai_summary, source: plan.summary_source } : null)
    if (!plan.ai_summary) api(`/plans/${plan.id}/summary`, { method: 'POST' }).then(setSummary).catch(() => {})
  }, [plan?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (key, fn, done) => {
    setBusy(key); setErr(null)
    try { const d = await fn(); if (d?.meals) setData(d); if (done) toast(done) } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (loading && !plan) return <Spinner label={t('Setting the table…')} />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!plan) {
    return (
      <Card className="mx-auto max-w-xl">
        <Empty icon={CalendarDays} title={t('No plan yet this week')}>
          {t("Answer ten short questions and we'll plan your week from this week's deals.")}
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="accent" onClick={() => nav('/setup')}>{t('Start')}</Button>
            <Button variant="ghost" busy={busy === 'gen'} onClick={() => act('gen', () => api('/plans/generate', { method: 'POST', body: {} }))}>{t('Use my saved answers')}</Button>
          </div>
        </Empty>
      </Card>
    )
  }

  const dates = weekDates(plan.week_start)
  const meal = plan.meals.find((m) => m.day === day) || plan.meals[0]
  const pct = Math.min(100, (plan.total_cost / plan.budget) * 100)
  const left = plan.budget - plan.total_cost
  const extraSlots = ['breakfast', 'lunch', 'snack'].filter((s) => plan.extras.some((e) => e.slot === s))
  const store = plan.store.name.replace(' (Demo)', '')

  return (
    <div>
      <Hub />
      <AnswersStrip />
      {me?.example && (
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
          <span>{t("You're looking around as a guest:")} <b>{t('a Halifax family of four with a peanut allergy')}</b>.</span>
        </div>
      )}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <div className="kicker">{t('Week of {date}', { date: dates[0] })} · {store}</div>
          <h1 className="display mt-3 text-4xl sm:text-5xl">
            {extraSlots.length
              ? <>{t('Your week,')} <TickMoney value={plan.total_cost} />.</>
              : t('{n} dinners, {cost}.', { n: t(WORDS[plan.meals.length] || String(plan.meals.length)), cost: money(plan.total_cost) })}
          </h1>
          <p className="mt-3 text-lg text-muted">
            {plan.over_budget
              ? tx("You save {saved} on this week's deals and go {over} over budget.", { saved: <b className="text-ok"><TickMoney value={plan.savings} fromZero /></b>, over: <b className="text-danger">{money(-left)}</b> })
              : tx("You save {saved} on this week's deals, with {left} of your budget to spare.", { saved: <b className="text-ok"><TickMoney value={plan.savings} fromZero /></b>, left: <b className="text-ink">{money(left)}</b> })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <Link to="/list" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-surface hover:bg-primary-strong"><ListChecks className="size-4" />{t('Shopping list')}</Link>
          <Button variant="ghost" busy={busy === 'regen'} onClick={() => act('regen', () => api('/plans/generate', { method: 'POST', body: { keep_locked: true } }), t('Re-planned'))}><RefreshCw className="size-4" />{t('Re-plan')}</Button>
          <Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" />{t('Print')}</Button>
        </div>
      </header>
      <ErrorBox error={err} />

      {/* dinners: menu board */}
      <h2 className="mt-8 font-serif text-2xl font-semibold">{t('Dinners')}</h2>
      <ol role="tablist" aria-label={t('Dinners this week')} className="stagger mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 no-print">
        {plan.meals.map((m) => {
          const on = m.day === meal.day
          return (
            <li key={m.day} role="presentation">
              <button role="tab" aria-selected={on} onClick={() => setDay(m.day)} className={`group block w-full text-left rounded-xl p-2 -m-2 transition ${on ? 'bg-surface ring-1 ring-line-strong shadow-sm' : 'hover:bg-surface/60'}`}>
                <div className="relative [perspective:900px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={m.recipe.key} initial={{ rotateY: -90, opacity: 0.4 }} exit={{ rotateY: 90, opacity: 0.4 }}
                      animate={m.feedback === 'never' ? { rotateX: 62, scale: 0.9, opacity: 0.45, rotateY: 0 } : { rotateX: 0, scale: 1, opacity: 1, rotateY: 0 }}
                      transition={{ duration: 0.28, ease: [0.3, 0.7, 0.3, 1] }} style={{ transformOrigin: '50% 0%' }}>
                      <FoodImg k={m.recipe.key} alt="" className="zoom-img aspect-[4/3] border-2 border-ink/80" rounded="rounded-lg">
                        <AnimatePresence>{m.locked && <motion.span key="lock" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 15 }} className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-surface/90 text-primary"><Lock className="size-3.5" /></motion.span>}</AnimatePresence>
                        {m.feedback === 'up' && <span className="absolute left-2 top-2 grid size-7 place-items-center rounded-md bg-surface/90 text-ok"><ThumbsUp className="size-3.5" /></span>}
                      </FoodImg>
                    </motion.div>
                  </AnimatePresence>
                  {m.feedback === 'never' && <span className="absolute inset-x-0 bottom-1 text-center text-xs font-semibold text-danger">{t('Never again')}</span>}
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <span className={`font-serif italic ${on ? 'text-accent' : 'text-muted'}`}>{t(m.day_name)} {dates[m.day].split(' ')[1]}</span>
                  <span className="text-sm text-muted num">{money(m.cost)}</span>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={m.recipe.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}
                    className={`font-serif font-semibold leading-snug ${on ? '' : 'text-ink/85'}`}>{m.recipe.title}</motion.div>
                </AnimatePresence>
                {on && <span className="mt-2 block h-0.5 w-10 rounded bg-accent anim-draw" />}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          {/* dinner detail */}
          <article key={meal.day} className="anim-step">
            <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:items-start">
              <div className="[perspective:1200px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={meal.recipe.key} initial={{ rotateY: -90, opacity: 0.4 }} animate={{ rotateY: 0, opacity: 1 }} exit={{ rotateY: 90, opacity: 0.4 }} transition={{ duration: 0.3, ease: [0.3, 0.7, 0.3, 1] }}>
                    <FoodImg k={meal.recipe.key} alt={meal.recipe.title} vtName={meal.recipe.key === lastDish() ? `dish-${meal.recipe.key}` : undefined} className="aspect-[4/3] border-2 border-ink/80" rounded="rounded-xl" />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div>
                <div className="kicker">{t(meal.day_name)}, {dates[meal.day]}</div>
                <h2 className="display mt-2 text-3xl">{meal.recipe.title}</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Chip>{t(CUISINE_LABELS[meal.recipe.cuisine] || label(meal.recipe.cuisine))}</Chip>
                  <Chip><Clock className="size-3" />{meal.recipe.cook_min} min</Chip>
                  <Chip>{money(meal.cost)}</Chip>
                  {[...new Set(meal.ingredients.map((i) => i.deal_type).filter(Boolean))].map((x) => <DealChip key={x} type={x} />)}
                </div>
                <div className="mt-5 border-l-2 border-accent pl-4">
                  <div className="font-serif italic text-accent">{t('Why this dinner')}</div>
                  <ul className="mt-2 space-y-1.5">{meal.reasons.map((r, i) => <Reason key={i} r={r} compact />)}</ul>
                </div>
                <div className="mt-5 flex flex-wrap gap-2 no-print">
                  <Button size="sm" variant={meal.locked ? 'soft' : 'ghost'} busy={busy === 'lock'}
                    onClick={() => act('lock', () => api(`/plans/${plan.id}/meals/${meal.day}`, { method: 'PATCH', body: { locked: !meal.locked } }), meal.locked ? t('Unlocked') : t('Kept for this week'))}>
                    <motion.span key={String(meal.locked)} className="inline-flex" initial={{ y: -5, rotate: meal.locked ? -18 : 18, scale: 0.7 }} animate={{ y: 0, rotate: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 700, damping: 14 }}>{meal.locked ? <Lock className="size-4" /> : <LockOpen className="size-4" />}</motion.span>
                    {meal.locked ? t('Kept') : t('Keep this one')}
                  </Button>
                  <Button size="sm" variant="ghost" busy={busy === 'swap'} disabled={meal.locked}
                    onClick={() => act('swap', () => api(`/plans/${plan.id}/meals/${meal.day}/swap`, { method: 'POST' }), t('Swapped'))}>
                    <Repeat2 className="size-4" />{t('Something else')}
                  </Button>
                  <Link to={`/recipe/${meal.recipe.id}`} data-vt-key={meal.recipe.key} className="inline-flex h-8 items-center gap-1 px-2 text-sm font-semibold text-primary hover:underline underline-offset-4">{t('Full recipe')} <ArrowRight className="size-3.5" /></Link>
                </div>
                <div className="mt-4 no-print">
                  <Feedback recipeId={meal.recipe.id} value={meal.feedback}
                    onChange={(f) => {
                      setData((d) => ({ ...d, meals: d.meals.map((m) => (m.recipe.id === meal.recipe.id ? { ...m, feedback: f } : m)) }))
                      setNote(f === 'never' ? t("Got it. We won't suggest this again. Tap Something else to replace it now.") : f ? t('Thanks. Future plans will take this into account.') : null)
                    }} />
                  {note && <p className="mt-2 text-sm text-muted" role="status">{note}</p>}
                </div>
              </div>
            </div>

            <div className="mt-10 grid gap-10 md:grid-cols-2">
              <section>
                <h3 className="font-serif text-xl font-semibold">{t('Ingredients')}</h3>
                <p className="text-sm text-muted">{t('For {n}, plus salt, pepper and oil', { n: plan.household.adults + plan.household.kids })}</p>
                <ul className="mt-3">
                  {meal.ingredients.map((i) => (
                    <li key={i.product_id} className="rule-dashed flex items-center gap-3 py-2.5">
                      <FoodImg kind="products" k={i.key} category={i.category} group={i.group} className="size-10 shrink-0" rounded="rounded-md" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[0.95rem] font-medium leading-snug">{i.name}</div>
                        <div className="text-xs text-muted">{i.in_pantry ? t('From your pantry') : i.swapped_from ? t('Safe swap for {name}', { name: i.swapped_from }) : i.pack_label}</div>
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
                <h3 className="font-serif text-xl font-semibold">{t('Method')}</h3>
                <ol className="mt-3 space-y-4">
                  {meal.recipe.steps.map((s, i) => (
                    <li key={i} className="flex gap-4"><span className="font-serif text-2xl font-semibold leading-none text-accent num">{i + 1}</span><span className="leading-relaxed">{s}</span></li>
                  ))}
                </ol>
              </section>
            </div>
          </article>

          {/* breakfast / lunch / snacks */}
          {extraSlots.length > 0 ? extraSlots.map((slot) => (
            <section key={slot} className="mt-14">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                <h2 className="font-serif text-2xl font-semibold">{t(SLOT_NAMES[slot])}</h2>
                <span className="text-sm text-muted num">{t('{spent} of {cap} set aside', { spent: money(plan.spend[slot] || 0), cap: money(plan.budgets[slot] || 0) })}</span>
              </div>
              <div className="stagger mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plan.extras.filter((e) => e.slot === slot).map((e) => (
                  <Card key={e.id} className="overflow-hidden">
                    <Link to={`/recipe/${e.recipe.id}`} data-vt-key={e.recipe.key} className="block"><FoodImg k={e.recipe.key} alt={e.recipe.title} vtName={e.recipe.key === lastDish() ? `dish-${e.recipe.key}` : undefined} className="aspect-[16/10] border-b-2 border-ink/80" rounded="" /></Link>
                    <div className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {DAY_SHORT.map((d, i) => (
                          <span key={d} className={`rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${e.covers.includes(i) ? 'bg-primary text-surface' : 'bg-surface-2 text-muted'}`}>{t(d)}</span>
                        ))}
                      </div>
                      <Link to={`/recipe/${e.recipe.id}`} data-vt-key={e.recipe.key} className="mt-2 block font-serif text-lg font-semibold leading-snug hover:underline underline-offset-4">{e.recipe.title}</Link>
                      <div className="mt-1 text-sm text-muted num">{money(e.cost)} {t('for the week')} · {e.recipe.cook_min} min</div>
                      <ul className="mt-3 space-y-1">{e.reasons.slice(1, 3).map((r, i) => <Reason key={i} r={r} compact />)}</ul>
                      <div className="mt-3 no-print"><Feedback compact recipeId={e.recipe.id} value={e.feedback} /></div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )) : (
            <section className="mt-14 rounded-xl border border-dashed border-line-strong p-6 no-print">
              <h2 className="font-serif text-xl font-semibold">{t('Breakfasts, lunches and snacks too?')}</h2>
              <p className="mt-1 text-muted">{t('Add them in your answers and we plan the whole week inside one budget.')}</p>
              <Link to="/setup" className="mt-3 inline-flex items-center gap-1 font-semibold text-primary">{t('Update my answers')} <ArrowRight className="size-4" /></Link>
            </section>
          )}
        </div>

        {/* receipt + note */}
        <aside className="space-y-6 lg:sticky lg:top-24 self-start">
          <div className="card-flat receipt p-5">
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-lg font-semibold">{t('This week')}</span>
              <span className="text-sm text-muted">{t(plan.household.personality.name)}</span>
            </div>
            <dl className="mt-3 text-sm">
              {Object.entries(plan.spend).map(([slot, v]) => (
                <div key={slot} className="rule-dashed flex justify-between py-2"><dt className="text-muted">{t(SLOT_NAMES[slot])}</dt><dd><TickMoney value={v} /></dd></div>
              ))}
              <div className="rule-dashed flex justify-between py-2"><dt className="text-muted">{t('Items to buy')}</dt><dd className="num">{plan.list_count}</dd></div>
              <div className="rule-dashed flex justify-between py-2"><dt className="text-muted">{t('Regular price')}</dt><dd className="num line-through text-muted">{money(plan.regular_cost)}</dd></div>
              <div className="rule-dashed flex justify-between py-2"><dt className="text-muted">{t('Deals saved')}</dt><dd className="text-ok">-<TickMoney value={plan.savings} /></dd></div>
              <div className="flex justify-between border-t-2 border-ink pt-2.5 text-base font-semibold"><dt>{t('Total')}</dt><dd><TickMoney value={plan.total_cost} /></dd></div>
              <div className="flex justify-between py-1 text-muted"><dt className="flex items-center gap-1"><Star className="size-3.5 text-gold" />{t('Scene+ points (est.)')}</dt><dd className="num">{plan.est_points.toLocaleString()}</dd></div>
            </dl>
            <p className="mt-1 text-xs text-muted">{t('Meal costs count only what each recipe uses; the total is whole packs from the store.')}</p>
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted"><span>{t('Budget used')}</span><span className="num">{money(plan.total_cost)} / {money(plan.budget)}</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line overflow-hidden"><div className={`h-full rounded-full transition-[width] duration-700 ease-out ${plan.over_budget ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${pct}%` }} /></div>
            </div>
            <Link to="/setup" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary no-print"><Pencil className="size-3.5" />{t('Change my answers')}</Link>
          </div>

          <figure className="border-l-2 border-primary pl-5">
            <div className="flex items-center justify-between">
              <figcaption className="font-serif italic text-accent">{t('The week at a glance')}</figcaption>
              {summary?.source === 'ai' && <Chip className="bg-primary-soft text-primary">{t('Written by AI')}</Chip>}
            </div>
            {summary ? (
              <blockquote className="anim-fade mt-2 space-y-3 font-serif text-[1.05rem] leading-relaxed">
                {summary.text.split('\n').map((x, i) => <p key={i} className={x.startsWith('Tip:') ? 'font-sans text-sm text-muted not-italic' : ''}>{x}</p>)}
              </blockquote>
            ) : <p className="mt-2 text-sm text-muted font-serif italic">{t('Writing your note…')}</p>}
            {summary?.source === 'ai' && <p className="mt-2 text-xs text-muted">{t("Written from this plan's facts only. Prices and allergy checks come from the planner.")}</p>}
          </figure>

          <div className="flex gap-3 text-sm">
            <ShieldCheck className="size-5 shrink-0 text-ok" />
            <p className="text-muted">
              {plan.household.allergens.length
                ? tx('Every ingredient was checked for {allergens} using human-verified product data.', { allergens: <b className="text-ink">{plan.household.allergens.map((a) => t(ALLERGEN_LABELS[a])).join(', ')}</b> })
                : t('No allergies on file. You can add them any time in your answers.')}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
