import { RefreshCw, ShieldAlert } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
const PlanMap = lazy(() => import('../../components/PlanMap'))
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button, Card, Chip, ErrorBox, PageHeader, Spinner, Stat } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money, money0 } from '../../lib/format'
import { t } from '../../lib/i18n'

// Single-series charts: one hue (the brand primary), recessive grid, tooltip on hover, no legend needed.
const AXIS = { stroke: 'var(--muted)', fontSize: 12, tickLine: false, axisLine: false }
const tip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)' }, cursor: { fill: 'var(--surface-2)', stroke: 'var(--line)' },
}
const compact = (v) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : v)
const DEAL_NAMES = { flyer: 'Flyer', scene_plus: 'Scene+', markdown: 'Enjoy Tonight', regular: 'Regular price' }

export default function Dashboard() {
  const { data, loading, error, reload } = useLoad(() => api('/admin/overview'), [])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [allCities, setAllCities] = useState(false)

  const rotate = async () => {
    setBusy(true); setMsg(null)
    try { const r = await api('/admin/rotate-week', { method: 'POST' }); setMsg(t('Published a fresh synthetic flyer: {n} deals across both banners.', { n: r.deals })); reload() }
    catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }

  if (loading && !data) return <Spinner label={t('Crunching the numbers…')} />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const k = data.kpis
  const series = data.series.map((d) => ({ ...d, label: new Date(d.date + 'T12:00').toLocaleDateString(document.documentElement.lang || 'en-CA', { month: 'short', day: 'numeric' }) }))

  return (
    <div>
      <PageHeader eyebrow={t('Head office')} title={t('Programme dashboard')}
        actions={<Button variant="ghost" busy={busy} onClick={rotate}><RefreshCw className="size-4" />{t('Rotate flyer week')}</Button>}>
        {t('Aggregated, anonymised results from every Empire store where families use Family Table: the 24 pilot stores and stores across Canada. Sample data, weighted to pilot scale. Groups smaller than {n} households are hidden.', { n: data.k_anon_min })}
      </PageHeader>
      {msg && <p className="mb-4 text-sm font-semibold text-primary">{msg}</p>}

      <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7 mb-6">
        <Stat label={t('Households planning')} value={k.households.toLocaleString()} />
        <Stat label={t('Plans this week')} value={k.plans_this_week.toLocaleString()} sub={t('{n} all time', { n: k.plans_total.toLocaleString() })} />
        <Stat label={t('Avg saving per plan')} value={money(k.avg_savings)} tone="text-ok" sub={t('on {x} avg spend', { x: money0(k.avg_spend) })} />
        <Stat label={t('Plans within budget')} value={t('{n}%', { n: k.within_budget_pct })} />
        <Stat label={t('Markdown units rescued')} value={k.markdown_units.toLocaleString()} sub={t('≈ {x} shrink avoided', { x: money0(k.shrink_avoided) })} />
        <Stat label={t('Atlantic-local share')} value={t('{n}%', { n: k.local_share_pct })} sub={t('of planned spend')} />
        <Stat label={t('Stores with households')} value={k.stores_active.toLocaleString()} sub={t('in {n} towns and cities', { n: k.cities_active })} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-serif text-lg font-semibold">{t('Plans created per day')}</h2>
          <p className="text-sm text-muted">{t('Last 6 weeks')}</p>
          <div className="h-64 mt-3">
            <ResponsiveContainer>
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="0" vertical={false} />
                <XAxis dataKey="label" {...AXIS} interval={6} />
                <YAxis {...AXIS} allowDecimals={false} tickFormatter={compact} width={48} />
                <Tooltip {...tip} formatter={(v) => [v.toLocaleString(), t('Plans')]} />
                <Line type="linear" dataKey="plans" stroke="var(--primary)" strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-serif text-lg font-semibold">{t('Most-planned items this week')}</h2>
          <p className="text-sm text-muted">{t('Packs across all current plans')}</p>
          <div className="h-64 mt-3">
            <ResponsiveContainer>
              <BarChart data={data.top_items} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} barCategoryGap={4}>
                <CartesianGrid stroke="var(--line)" horizontal={false} />
                <XAxis type="number" {...AXIS} allowDecimals={false} tickFormatter={compact} />
                <YAxis type="category" dataKey="name" {...AXIS} interval={0} fontSize={11} width={150} tickFormatter={(v) => (v.length > 22 ? v.slice(0, 21) + '…' : v)} />
                <Tooltip {...tip} formatter={(v) => [v.toLocaleString(), t('Packs')]} />
                <Bar dataKey="packs" fill="var(--primary)" radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 mt-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="font-serif text-lg font-semibold">{t('Where people are planning')}</h2>
          <p className="text-sm text-muted mb-3">{t('Plans this week by store (hidden where fewer than {n} households)', { n: data.k_anon_min })}</p>
          <Suspense fallback={<div className="h-80 rounded-2xl bg-surface-2" />}><PlanMap className="h-80" stores={data.stores} /></Suspense>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: '#c8432a' }} />{t('Pilot store')}</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: '#2f7a5a' }} />{t('Other Empire store')}</span>
            <span>{t('Circle size: plans this week')}</span>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-serif text-lg font-semibold">{t('How shoppers are saving')}</h2>
          <p className="text-sm text-muted">{t('List items by price source, all time')}</p>
          <div className="h-56 mt-3">
            <ResponsiveContainer>
              <BarChart data={data.deal_mix.map((d) => ({ ...d, name: t(DEAL_NAMES[d.type] || d.type) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="name" {...AXIS} />
                <YAxis {...AXIS} allowDecimals={false} tickFormatter={compact} width={48} />
                <Tooltip {...tip} formatter={(v) => [v.toLocaleString(), t('Items')]} />
                <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
            <b>{t('Store objective:')}</b> {t("{n} packs of overstocked stock went into shopper plans this week. That's capped so it never outweighs shopper savings.", { n: k.overstock_moved.toLocaleString() })}
          </div>
          {k.pending_verification > 0 && (
            <Link to="/admin/verification" className="mt-3 flex items-center gap-2 rounded-xl border border-gold/40 bg-gold-soft p-4 text-sm font-semibold text-gold">
              <ShieldAlert className="size-5" /> {t('{n} allergen or diet tags awaiting human review', { n: k.pending_verification })}
            </Link>
          )}
        </Card>
      </div>

      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="text-left p-5 pb-2 font-serif text-lg font-semibold">{t('By region')}</caption>
          <thead className="text-left text-muted"><tr><th className="px-5 py-2">{t('Region')}</th><th className="px-5 py-2 text-right">{t('Stores')}</th><th className="px-5 py-2 text-right">{t('Households')}</th><th className="px-5 py-2 text-right">{t('Plans')}</th><th className="px-5 py-2 text-right">{t('Avg spend')}</th><th className="px-5 py-2 text-right">{t('Avg saving')}</th></tr></thead>
          <tbody>
            {(data.regions || []).map((r) => (
              <tr key={r.region} className="border-t border-line">
                <td className="px-5 py-2.5 font-semibold">{t(r.region)}</td>
                <td className="px-5 py-2.5 text-right num">{r.stores.toLocaleString()}</td>
                <td className="px-5 py-2.5 text-right num">{r.households.toLocaleString()}</td>
                <td className="px-5 py-2.5 text-right num">{r.plans.toLocaleString()}</td>
                <td className="px-5 py-2.5 text-right num">{r.avg_spend == null ? '·' : money(r.avg_spend)}</td>
                <td className="px-5 py-2.5 text-right num text-ok">{r.avg_savings == null ? '·' : money(r.avg_savings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 pb-4 text-xs text-muted">{t('Savings run higher in Atlantic Canada, where pilot stores add same-day markdowns to the flyer and Scene+ offers.')}</p>
      </Card>

      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="text-left p-5 pb-2 font-serif text-lg font-semibold">{t('By city')} <span className="font-sans text-sm font-normal text-muted">{t('{n} towns and cities', { n: data.cities.length })}</span></caption>
          <thead className="text-left text-muted"><tr><th className="px-5 py-2">{t('City')}</th><th className="px-5 py-2 text-right">{t('Households')}</th><th className="px-5 py-2 text-right">{t('Plans')}</th><th className="px-5 py-2 text-right">{t('Avg spend')}</th><th className="px-5 py-2 text-right">{t('Avg saving')}</th></tr></thead>
          <tbody>
            {data.cities.slice(0, allCities ? undefined : 12).map((c) => (
              <tr key={`${c.city}|${c.province}`} className="border-t border-line">
                <td className="px-5 py-2.5 font-semibold">{c.city} <span className="text-muted font-normal">{c.province}</span></td>
                {c.suppressed ? <td colSpan={4} className="px-5 py-2.5 text-right"><Chip>{t('Hidden: fewer than {n} households', { n: data.k_anon_min })}</Chip></td> : <>
                  <td className="px-5 py-2.5 text-right num">{c.households.toLocaleString()}</td>
                  <td className="px-5 py-2.5 text-right num">{c.plans.toLocaleString()}</td>
                  <td className="px-5 py-2.5 text-right num">{money(c.avg_spend)}</td>
                  <td className="px-5 py-2.5 text-right num text-ok">{money(c.avg_savings)}</td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
        {data.cities.length > 12 && (
          <div className="px-5 pb-4"><Button variant="ghost" size="sm" onClick={() => setAllCities((v) => !v)}>
            {allCities ? t('Show the top 12') : t('Show all {n}', { n: data.cities.length })}</Button></div>
        )}
      </Card>
    </div>
  )
}
