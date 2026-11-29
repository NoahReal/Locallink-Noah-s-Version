import { AlertTriangle, CheckCircle2, Clock, PackageX, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Button, Card, Chip, Empty, ErrorBox, PageHeader, Spinner, Stat } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { StorePicker, useStoreParam } from './common'

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4)
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}

export default function Restock() {
  const { qs, sid, setSid, isAdmin } = useStoreParam()
  const ov = useLoad(() => api(`/team/overview${qs}`), [qs])
  const q = useLoad(() => api(`/team/restock${qs}`), [qs])
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)

  const resolve = async (pid, resolution) => {
    setBusy(`${pid}${resolution}`); setErr(null)
    try {
      await api(`/team/restock/${pid}/resolve${qs}`, { method: 'POST', body: { resolution } })
      q.setData((d) => ({ ...d, queue: d.queue.filter((r) => r.product.id !== pid) }))
      ov.reload()
    } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (q.loading && !q.data) return <Spinner />
  if (q.error) return <ErrorBox error={q.error} onRetry={q.reload} />
  return (
    <div>
      <PageHeader eyebrow={q.data.store.name.replace(' (Demo)', '')} title="Restock Pulse"
        actions={<>{isAdmin && <StorePicker sid={sid} setSid={setSid} />}<Button variant="ghost" onClick={() => { q.reload(); ov.reload() }}><RefreshCw className="size-4" />Refresh</Button></>}>
        Anonymous "shelf is empty" taps from shoppers, ranked by how many people hit the gap, how recently, and how many plans this week need the item.
      </PageHeader>
      {ov.data && (
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4 mb-6">
          <Stat label="Open shelf reports" value={ov.data.open_reports} tone="text-danger" />
          <Stat label="Products affected" value={ov.data.products_reported} />
          <Stat label="Markdowns live" value={ov.data.markdowns_live} />
          <Stat label="Plans this week" value={ov.data.plans_this_week} sub="Shoppers planning at this store" />
        </div>
      )}
      <ErrorBox error={err} />
      {q.data.queue.length === 0 ? <Card><Empty icon={CheckCircle2} title="All clear">No open shelf reports. Nice work.</Empty></Card> : (
        <div className="stagger space-y-3">
          {q.data.queue.map((r, i) => (
            <Card key={r.product.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
              <span className={`grid size-9 shrink-0 place-items-center rounded-lg font-bold ${i < 3 ? 'bg-danger text-white' : 'bg-surface-2'}`}>{i + 1}</span>
              <FoodImg kind="products" k={r.product.key} category={r.product.category} group={r.product.swap_group || r.product.group} className="size-14 shrink-0" rounded="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{r.product.name}</div>
                <div className="text-sm text-muted">{r.aisle_label}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Chip className="bg-danger-soft text-danger"><AlertTriangle className="size-3" />{r.reports} report{r.reports > 1 ? 's' : ''}</Chip>
                  <Chip><Clock className="size-3" />last {ago(r.last_reported)}</Chip>
                  {r.planned_packs > 0 && <Chip className="bg-primary-soft text-primary">{r.planned_packs} pack{r.planned_packs !== 1 ? "s" : ""} in plans</Chip>}
                  <Chip className={r.likely.startsWith('In backroom') ? 'bg-ok-soft text-ok' : 'bg-gold-soft text-gold'}>{r.likely}{r.on_hand != null && ` · ${r.on_hand} on hand`}</Chip>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" busy={busy === `${r.product.id}restocked`} onClick={() => resolve(r.product.id, 'restocked')}><CheckCircle2 className="size-4" />Restocked</Button>
                <Button size="sm" variant="danger" busy={busy === `${r.product.id}out`} onClick={() => resolve(r.product.id, 'out')}><PackageX className="size-4" />Truly out</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-muted">Marking an item "truly out" removes it from new plans at this store, so shoppers get a safe swap instead of a dead end.</p>
    </div>
  )
}
