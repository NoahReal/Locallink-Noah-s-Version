import { BadgePercent, Check, Clock, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import { BrandChip, Button, Card, Chip, DealChip, Empty, ErrorBox, OriginChip, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp, useLoad } from '../../lib/app'
import { money, timeLeft } from '../../lib/format'
import { t } from '../../lib/i18n'

const TYPES = [['all', 'All deals'], ['markdown', 'Enjoy Tonight'], ['flyer', 'Flyer'], ['scene_plus', 'Scene+']]
const CATS = ['Produce', 'Meat & Seafood', 'Dairy & Eggs', 'Bakery', 'Pantry', 'Frozen']

export default function Deals() {
  const { me } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useLoad(() => api('/deals'), [])
  const [type, setType] = useState('all')
  const [cat, setCat] = useState(null)
  const [local, setLocal] = useState(false)
  const [q, setQ] = useState(params.get('q') || '')
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)

  const rows = useMemo(() => (data?.deals || []).filter((d) =>
    (type === 'all' || d.type === type) && (!cat || d.product.category === cat) && (!local || d.product.origin === 'local_atlantic')
    && (!q || d.product.name.toLowerCase().includes(q.toLowerCase()))), [data, type, cat, local, q])

  const anchor = async (d) => {
    setBusy(d.id); setErr(null)
    try { await api('/plans/generate', { method: 'POST', body: { keep_locked: true, anchors: [d.product.id] } }); nav('/plan') }
    catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (loading) return <Spinner label={t("Loading deals…")} />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  return (
    <div>
      <PageHeader eyebrow={data.store.name.replace(' (Demo)', '')} title={t("This week's deals")}>{t("Flyer prices, Scene+ bonus offers and today's \"Enjoy Tonight\" markdowns at your store, all in one feed.")}</PageHeader>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div role="tablist" className="inline-flex rounded-lg bg-surface-2 p-1">
          {TYPES.map(([id, l]) => (
            <button key={id} role="tab" aria-selected={type === id} onClick={() => setType(id)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${type === id ? 'bg-surface shadow text-ink' : 'text-muted'}`}>{l}</button>
          ))}
        </div>
        <label className="ml-auto flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4">
          <Search className="size-4 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Filter deals")} aria-label={t("Filter deals")} className="bg-transparent outline-none w-40" />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {CATS.map((c) => (
          <button key={c} onClick={() => setCat(cat === c ? null : c)} aria-pressed={cat === c}
            className={`rounded-lg border px-3 py-1 text-sm font-semibold ${cat === c ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>{c}</button>
        ))}
        <button onClick={() => setLocal(!local)} aria-pressed={local}
          className={`rounded-lg border px-3 py-1 text-sm font-semibold ${local ? 'border-maple bg-maple-soft text-maple' : 'border-line'}`}>{t("Atlantic local only")}</button>
      </div>
      <ErrorBox error={err} />
      {rows.length === 0 ? <Card><Empty icon={BadgePercent} title={t("No deals match")}>{t("Try another filter.")}</Empty></Card> : (
        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((d) => (
            <Card key={d.id} className="lift overflow-hidden flex flex-col">
              <FoodImg kind="products" k={d.product.key} category={d.product.category} group={d.product.swap_group || d.product.group} alt={d.product.name} className="h-36" rounded="">
                <div className="absolute left-2 top-2 flex gap-1"><DealChip type={d.type} /><OriginChip origin={d.product.origin} /></div>
                {d.type === 'markdown' && <span className="absolute right-2 top-2 rounded-lg bg-black/60 px-2 py-0.5 text-xs font-semibold text-white flex items-center gap-1"><Clock className="size-3" />{timeLeft(d.ends_at)}</span>}
              </FoodImg>
              <div className="flex flex-1 flex-col p-4">
                <div className="font-semibold leading-tight">{d.product.name}</div>
                <div className="flex items-center gap-1.5 text-sm text-muted">{d.product.pack_label} <BrandChip brand={d.product.brand} /></div>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-2xl font-extrabold num">{money(d.deal_price)}</span>
                  {d.pct_off > 0 && <span className="text-sm text-muted line-through num mb-1">{money(d.regular_price)}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {d.pct_off > 0 && <Chip className="bg-ok-soft text-ok">Save {d.pct_off}%</Chip>}
                  {d.scene_points > 0 && <Chip className="bg-gold-soft text-gold">+{d.scene_points} pts</Chip>}
                  {d.qty_available && <Chip>{d.qty_available} left</Chip>}
                </div>
                {me?.role === 'customer' && (
                  <div className="mt-auto pt-4">
                    {d.in_plan ? <Chip className="bg-primary-soft text-primary"><Check className="size-3" />{t("In your plan")}</Chip> : (
                      <Button size="sm" variant="soft" className="w-full" busy={busy === d.id} onClick={() => anchor(d)}><Plus className="size-4" />{t("Build a meal around this")}</Button>
                    )}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
