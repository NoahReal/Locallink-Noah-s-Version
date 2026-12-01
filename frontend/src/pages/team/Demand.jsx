import { useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Card, Chip, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { StorePicker, useStoreParam } from './common'
import { t } from '../../lib/i18n'

const TONE = {
  'Re-order': 'bg-danger-soft text-danger', 'Pull forward from backroom': 'bg-gold-soft text-gold',
  'Overstock: consider markdown': 'bg-primary-soft text-info', OK: 'bg-ok-soft text-ok',
}

export default function Demand() {
  const { qs, sid, setSid, isAdmin } = useStoreParam()
  const { data, loading, error, reload, setData } = useLoad(() => api(`/team/demand${qs}`), [qs])
  const [err, setErr] = useState(null)

  const setPush = async (pid, v) => {
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.product.id === pid ? { ...r, push_weight: v } : r)) }))
    try { await api(`/team/inventory/${pid}${qs}`, { method: 'PATCH', body: { push_weight: v } }) } catch (e) { setErr(e); reload() }
  }

  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <div>
      <PageHeader eyebrow={data.store.name.replace(' (Demo)', '')} title={t('Planned demand')}
        actions={isAdmin && <StorePicker sid={sid} setSid={setSid} />}>
        {t("What shoppers at this store have planned this week, against what's on hand. Use \"Help move this\" to have the planner favour overstocked fresh items. It's capped so shopper savings always come first.")}
      </PageHeader>
      <ErrorBox error={err} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr><th className="p-3">{t('Product')}</th><th className="p-3 text-right">{t('Planned')}</th><th className="p-3 text-right">{t('Households')}</th><th className="p-3 text-right">{t('On hand')}</th><th className="p-3">{t('Action')}</th><th className="p-3">{t('Help move this')}</th></tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.product.id} className="border-t border-line">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <FoodImg kind="products" k={r.product.key} category={r.product.category} group={r.product.swap_group || r.product.group} className="size-10 shrink-0" rounded="rounded-lg" />
                    <div><div className="font-semibold">{r.product.name}</div><div className="text-xs text-muted">{t(r.product.category)} · {t('usual {n}/wk', { n: r.expected_weekly })}</div></div>
                  </div>
                </td>
                <td className="p-3 text-right font-bold num">{r.planned_packs}</td>
                <td className="p-3 text-right num">{r.households}</td>
                <td className="p-3 text-right num">{r.on_hand}</td>
                <td className="p-3"><Chip className={TONE[r.status]}>{t(r.status)}</Chip></td>
                <td className="p-3">
                  <input type="range" min={0} max={1} step={0.1} value={r.push_weight} aria-label={t('Help move {name}', { name: r.product.name })}
                    onChange={(e) => setPush(r.product.id, +e.target.value)} className="w-28 accent-[var(--primary)]" />
                  <span className="ml-2 text-xs text-muted num">{Math.round(r.push_weight * 100)}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-4 text-xs text-muted">{t('Privacy: only totals are shown here. Teammates never see who planned what.')}</p>
    </div>
  )
}
