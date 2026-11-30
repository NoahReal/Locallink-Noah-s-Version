import { Coffee, Cookie, Leaf, PiggyBank, Sandwich, Star, Tag, UtensilsCrossed, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { Card, Empty, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money } from '../../lib/format'
import { t } from '../../lib/i18n'
import { SLOT_NAMES } from './Plan'

// Single-hue bars; values are always printed (never colour alone).
function Bars({ rows, max }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span><span className="num font-semibold">{money(r.value)}</span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${Math.max(2, (r.value / (max || 1)) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

const SAVE = { flyer: ['Flyer prices', Tag], scene_plus: ['Scene+ offers', Star], markdown: ['Enjoy Tonight markdowns', Zap] }
const SLOT_ICON = { dinner: UtensilsCrossed, breakfast: Coffee, lunch: Sandwich, snack: Cookie }

export default function Budget() {
  const plan = useLoad(() => api('/plans/current'), [])
  const list = useLoad(() => (plan.data ? api(`/plans/${plan.data.id}/list`) : Promise.resolve(null)), [plan.data?.id])

  if (plan.loading || list.loading) return <Spinner label={t('Adding it up…')} />
  if (plan.error || list.error) return <ErrorBox error={plan.error || list.error} />
  if (!plan.data || !list.data) {
    return <Card><Empty icon={PiggyBank} title={t('Nothing to budget yet')}>{t('Plan your week first.')} <Link className="font-semibold text-primary" to="/plan">{t('Go to this week')}</Link></Empty></Card>
  }
  const P = plan.data
  const L = list.data
  const items = L.groups.flatMap((g) => g.items)
  const left = P.budget - L.total
  const used = Math.min(100, (L.total / P.budget) * 100)

  const section = (l) => (l.startsWith('Aisle') ? l.split(' · ')[1].replace(/^./, (c) => c.toUpperCase()) : l.split(' · ')[0])
  const aisleRows = Object.values(L.groups.map((g) => ({ label: t(section(g.label)), value: g.items.reduce((a, i) => a + i.line_total, 0) }))
    .reduce((acc, r) => { (acc[r.label] ||= { label: r.label, value: 0 }).value += r.value; return acc }, {}))
    .sort((a, b) => b.value - a.value)
  const perDinner = P.meals.map((m) => ({ label: `${t(m.day_name)}: ${m.recipe.title}`, value: m.cost }))
  const savings = items.reduce((acc, i) => {
    if (i.deal_type && i.regular_price > i.unit_price) acc[i.deal_type] = (acc[i.deal_type] || 0) + (i.regular_price - i.unit_price) * i.packs
    return acc
  }, {})
  const local = items.filter((i) => i.product.origin === 'local_atlantic').reduce((a, i) => a + i.line_total, 0)
  const compliments = items.filter((i) => i.product.brand === 'Compliments').length
  const slots = Object.keys(P.budgets)

  return (
    <div>
      <Hub />
      <PageHeader eyebrow={t('Week of {date}', { date: new Date(P.week_start + 'T12:00').toLocaleDateString(document.documentElement.lang, { month: 'short', day: 'numeric' }) })} title={t('Budgeting')}>
        {t("Where this week's grocery money goes, meal by meal, and how much the deals saved you.")}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="p-6">
          <div className="kicker">{t('This week')}</div>
          <div className="mt-3 font-serif text-6xl font-semibold num leading-none">{money(L.total)}</div>
          <div className="mt-2 text-muted">{t('of a {budget} budget', { budget: money(P.budget) })}</div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(used)} aria-valuemin={0} aria-valuemax={100} aria-label={t('Budget used')}>
            <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${left < 0 ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${used}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-sm"><span className="text-muted">{t('{n}% used', { n: Math.round(used) })}</span>
            <span className={`font-semibold ${left < 0 ? 'text-danger' : 'text-ok'}`}>{left < 0 ? t('{x} over', { x: money(-left) }) : t('{x} left', { x: money(left) })}</span></div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-ok-soft p-3"><div className="text-xs font-semibold text-ok">{t('Saved on deals')}</div><div className="font-serif text-2xl font-semibold text-ok num">{money(L.savings)}</div></div>
            <div className="rounded-lg bg-surface-2 p-3"><div className="text-xs font-semibold text-muted">{t('Per person, per day')}</div><div className="font-serif text-2xl font-semibold num">{money(L.total / 7 / Math.max(1, P.household.adults + P.household.kids))}</div></div>
          </div>
        </Card>

        {/* by meal type: share of budget vs what the recipes use */}
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-serif text-xl font-semibold">{t('By meal')}</h2>
          <p className="mb-5 text-sm text-muted">{t('Your budget is shared between the meals you plan. Bars show what each meal type uses against its share.')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {slots.map((slot) => {
              const Icon = SLOT_ICON[slot]
              const spent = P.spend[slot] || 0
              const cap = P.budgets[slot] || 1
              return (
                <div key={slot} className="rounded-xl border border-line p-4">
                  <div className="flex items-center gap-2 font-semibold"><Icon className="size-4 text-accent" />{t(SLOT_NAMES[slot])}</div>
                  <div className="mt-2 flex items-baseline justify-between"><span className="font-serif text-2xl font-semibold num">{money(spent)}</span><span className="text-sm text-muted num">{t('of')} {money(cap)}</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${spent > cap ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${Math.min(100, (spent / cap) * 100)}%` }} /></div>
                </div>
              )
            })}
          </div>
          {slots.length === 1 && (
            <p className="mt-4 text-sm text-muted">{t('Only dinners are planned.')} <Link to="/setup" className="font-semibold text-primary">{t('Add breakfasts, lunches and snacks')}</Link></p>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">{t('Each dinner')}</h2>
          <p className="mb-4 text-sm text-muted">{t('What the ingredients a dinner uses cost.')}</p>
          <Bars rows={perDinner} max={Math.max(...perDinner.map((r) => r.value))} />
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">{t('By section of the store')}</h2>
          <p className="mb-4 text-sm text-muted">{t('Your list total, grouped.')}</p>
          <Bars rows={aisleRows} max={Math.max(...aisleRows.map((r) => r.value))} />
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">{t('How you saved {x}', { x: money(L.savings) })}</h2>
          <div className="mt-4 space-y-3">
            {['flyer', 'scene_plus', 'markdown'].map((k) => {
              const [lbl, Icon] = SAVE[k]
              return (
                <div key={k} className="flex items-center gap-3 rounded-xl border border-line p-3">
                  <Icon className="size-5 text-accent" />
                  <div className="flex-1 text-sm text-muted">{t(lbl)}</div>
                  <div className="font-serif text-xl font-semibold num">{money(savings[k] || 0)}</div>
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-sm text-muted">
            {t('Plus about {n} Scene+ points (est.).', { n: P.est_points.toLocaleString() })} {compliments > 0 && t('{n} items are Compliments, Sobeys’ own brand.', { n: compliments })}{' '}
            <span className="inline-flex items-center gap-1"><Leaf className="size-3.5 text-maple" />{t('{x} goes to Atlantic-grown or Atlantic-made food.', { x: money(local) })}</span>
          </p>
        </Card>

        <Card className="p-6 lg:col-span-3">
          <h2 className="font-serif text-xl font-semibold">{t('Ways to spend less')}</h2>
          <ul className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
            <li className="flex gap-3"><FoodImg kind="products" k="rice" group="rice" className="size-10 shrink-0" rounded="rounded-md" /><span>{t("Tell us what's already in your cupboard so we don't buy it twice.")} <Link className="font-semibold text-primary" to="/setup">{t('Update pantry')}</Link></span></li>
            <li className="flex gap-3"><FoodImg kind="products" k="pork_chops" group="pork_cut" className="size-10 shrink-0" rounded="rounded-md" /><span>{t('Check')} <Link className="font-semibold text-primary" to="/tonight">{t("Tonight's markdowns")}</Link> {t('for 30–50% off fresh meat and produce.')}</span></li>
            <li className="flex gap-3"><FoodImg kind="products" k="penne" group="pasta" className="size-10 shrink-0" rounded="rounded-md" /><span>{t('Ask the assistant to "make it cheaper" and it re-plans with the lowest prices first.')}</span></li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
