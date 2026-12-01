import { AlertTriangle, CheckCircle2, Clock, PackageX, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Button, Card, Chip, Empty, ErrorBox, PageHeader, Spinner, Stat } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { StorePicker, useStoreParam } from './common'
import { t } from '../../lib/i18n'

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4)
  return m < 60 ? t('{n} min ago', { n: m }) : t('{n} h ago', { n: Math.round(m / 60) })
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
      <PageHeader eyebrow={q.data.store.name.replace(' (Demo)', '')} title={t('Restock Pulse')}
        actions={<>{isAdmin && <StorePicker sid={sid} setSid={setSid} />}<Button variant="ghost" onClick={() => { q.reload(); ov.reload() }}><RefreshCw className="size-4" />{t('Refresh')}</Button></>}>
        {t('Anonymous "shelf is empty" taps from shoppers, ranked by how many people hit the gap, how recently, and how many plans this week need the item.')}
      </PageHeader>
      {ov.data && (
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4 mb-6">
          <Stat label={t('Open shelf reports')} value={ov.data.open_reports} tone="text-danger" />
          <Stat label={t('Products affected')} value={ov.data.products_reported} />
          <Stat label={t('Markdowns live')} value={ov.data.markdowns_live} />
          <Stat label={t('Plans this week')} value={ov.data.plans_this_week} sub={t('Shoppers planning at this store')} />
        </div>
      )}
      <ErrorBox error={err} />
      {q.data.queue.length === 0 ? <Card><Empty icon={CheckCircle2} title={t('All clear')}>{t('No open shelf reports. Nice work.')}</Empty></Card> : (
        <div className="stagger space-y-3">
          {q.data.queue.map((r, i) => (
            <Card key={r.product.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
              <span className={`grid size-9 shrink-0 place-items-center rounded-lg font-bold ${i < 3 ? 'bg-danger text-white' : 'bg-surface-2'}`}>{i + 1}</span>
              <FoodImg kind="products" k={r.product.key} category={r.product.category} group={r.product.swap_group || r.product.group} className="size-14 shrink-0" rounded="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{r.product.name}</div>
                <div className="text-sm text-muted">{t(r.aisle_label)}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Chip className="bg-danger-soft text-danger"><AlertTriangle className="size-3" />{t(r.reports > 1 ? '{n} reports' : '{n} report', { n: r.reports })}</Chip>
                  <Chip><Clock className="size-3" />{t('last {when}', { when: ago(r.last_reported) })}</Chip>
                  {r.planned_packs > 0 && <Chip className="bg-primary-soft text-primary">{t(r.planned_packs !== 1 ? '{n} packs in plans' : '{n} pack in plans', { n: r.planned_packs })}</Chip>}
                  <Chip className={r.likely.startsWith('In backroom') ? 'bg-ok-soft text-ok' : 'bg-gold-soft text-gold'}>{t(r.likely)}{r.on_hand != null && ` · ${t('{n} on hand', { n: r.on_hand })}`}</Chip>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" busy={busy === `${r.product.id}restocked`} onClick={() => resolve(r.product.id, 'restocked')}><CheckCircle2 className="size-4" />{t('Restocked')}</Button>
                <Button size="sm" variant="danger" busy={busy === `${r.product.id}out`} onClick={() => resolve(r.product.id, 'out')}><PackageX className="size-4" />{t('Truly out')}</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-muted">{t('Marking an item "truly out" removes it from new plans at this store, so shoppers get a safe swap instead of a dead end.')}</p>
    </div>
  )
}
