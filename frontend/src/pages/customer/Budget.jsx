import { Leaf, PiggyBank, Star, Tag, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { Card, Empty, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money } from '../../lib/format'

// Simple single-hue bars, value always labelled in text (never colour alone).
function Bars({ rows, max, unit = money }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span><span className="num font-semibold">{unit(r.value)}</span>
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

export default function Budget() {
  const plan = useLoad(() => api('/plans/current'), [])
  const list = useLoad(() => (plan.data ? api(`/plans/${plan.data.id}/list`) : Promise.resolve(null)), [plan.data?.id])

  if (plan.loading || list.loading) return <Spinner label="Adding it up…" />
  if (plan.error || list.error) return <ErrorBox error={plan.error || list.error} />
  if (!plan.data || !list.data) {
    return <Card><Empty icon={PiggyBank} title="Nothing to budget yet">Plan your week first. <Link className="font-semibold text-primary" to="/plan">Go to this week</Link></Empty></Card>
  }
  const P = plan.data
  const L = list.data
  const items = L.groups.flatMap((g) => g.items)
  const left = P.budget - L.total
  const used = Math.min(100, (L.total / P.budget) * 100)

  const section = (l) => (l.startsWith('Aisle') ? l.split(' · ')[1].replace(/^./, (c) => c.toUpperCase()) : l.split(' · ')[0])
  const byAisle = L.groups.map((g) => ({ label: section(g.label), value: g.items.reduce((a, i) => a + i.line_total, 0) }))
  const aisleRows = Object.values(byAisle.reduce((acc, r) => { (acc[r.label] ||= { label: r.label, value: 0 }).value += r.value; return acc }, {}))
    .sort((a, b) => b.value - a.value)
  const perDinner = P.meals.map((m) => ({ label: `${m.day_name}: ${m.recipe.title}`, value: m.cost }))
  const savings = Object.entries(items.reduce((acc, i) => {
    if (i.deal_type && i.regular_price > i.unit_price) acc[i.deal_type] = (acc[i.deal_type] || 0) + (i.regular_price - i.unit_price) * i.packs
    return acc
  }, {})).map(([t, v]) => ({ t, v }))
  const local = items.filter((i) => i.product.origin === 'local_atlantic').reduce((a, i) => a + i.line_total, 0)
  const compliments = items.filter((i) => i.product.brand === 'Compliments').length

  return (
    <div>
      <Hub />
      <PageHeader eyebrow={`Week of ${new Date(P.week_start + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}`} title="Budgeting">
        Where this week's grocery money goes, and how much the deals saved you.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <div className="kicker">This week</div>
          <div className="mt-3 font-serif text-6xl font-semibold num leading-none">{money(L.total)}</div>
          <div className="mt-2 text-muted">of a {money(P.budget)} budget</div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-surface-2">
            <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${left < 0 ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${used}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-sm"><span className="text-muted">{Math.round(used)}% used</span>
            <span className={`font-semibold ${left < 0 ? 'text-danger' : 'text-ok'}`}>{left < 0 ? `${money(-left)} over` : `${money(left)} left`}</span></div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-ok-soft p-3"><div className="text-xs font-semibold text-ok">Saved on deals</div><div className="font-serif text-2xl font-semibold text-ok num">{money(L.savings)}</div></div>
            <div className="rounded-lg bg-surface-2 p-3"><div className="text-xs font-semibold text-muted">Per dinner</div><div className="font-serif text-2xl font-semibold num">{money(L.total / Math.max(1, P.meals.length))}</div></div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">Each dinner</h2>
          <p className="mb-4 text-sm text-muted">What the ingredients a dinner uses cost.</p>
          <Bars rows={perDinner} max={Math.max(...perDinner.map((r) => r.value))} />
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">By section of the store</h2>
          <p className="mb-4 text-sm text-muted">Your list total, grouped.</p>
          <Bars rows={aisleRows} max={Math.max(...aisleRows.map((r) => r.value))} />
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="font-serif text-xl font-semibold">How you saved {money(L.savings)}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {['flyer', 'scene_plus', 'markdown'].map((t) => {
              const [lbl, Icon] = SAVE[t]
              const v = savings.find((s) => s.t === t)?.v || 0
              return (
                <div key={t} className="rounded-xl border border-line p-4">
                  <Icon className="size-5 text-accent" />
                  <div className="mt-2 font-serif text-2xl font-semibold num">{money(v)}</div>
                  <div className="text-sm text-muted">{lbl}</div>
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-sm text-muted">
            Plus about <b className="text-ink num">{P.est_points.toLocaleString()}</b> Scene+ points (est.). {compliments > 0 && <>{compliments} items are Compliments, Sobeys' own brand. </>}
            <span className="inline-flex items-center gap-1"><Leaf className="size-3.5 text-maple" />{money(local)} goes to Atlantic-grown or Atlantic-made food.</span>
          </p>
        </Card>

        <Card className="p-6">
          <h2 className="font-serif text-xl font-semibold">Ways to spend less</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="flex gap-3"><FoodImg kind="products" k="rice" group="rice" className="size-10 shrink-0" rounded="rounded-md" /><span>Tell us what's already in your cupboard so we don't buy it twice. <Link className="font-semibold text-primary" to="/setup">Update pantry</Link></span></li>
            <li className="flex gap-3"><FoodImg kind="products" k="pork_chops" group="pork_cut" className="size-10 shrink-0" rounded="rounded-md" /><span>Check <Link className="font-semibold text-primary" to="/tonight">Tonight's markdowns</Link> for 30–50% off fresh meat and produce.</span></li>
            <li className="flex gap-3"><FoodImg kind="products" k="penne" group="pasta" className="size-10 shrink-0" rounded="rounded-md" /><span>Switch to "Save the most" in your answers to lean harder on the flyer.</span></li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
