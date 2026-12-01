import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Card, Chip, ErrorBox, OriginChip, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { ALLERGEN_LABELS } from '../../lib/format'
import { t } from '../../lib/i18n'

export default function Products() {
  const { data, loading, error, reload, setData } = useLoad(() => api('/admin/products'), [])
  const [q, setQ] = useState('')
  const [err, setErr] = useState(null)
  const rows = useMemo(() => (data || []).filter((p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase())), [data, q])

  const setPrice = async (p, v) => {
    const price = +v
    if (!price || price === p.regular_price) return
    try { await api(`/admin/products/${p.id}`, { method: 'PATCH', body: { regular_price: price } }); setData((d) => d.map((x) => (x.id === p.id ? { ...x, regular_price: price } : x))) }
    catch (e) { setErr(e) }
  }

  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <div>
      <PageHeader eyebrow={t('Head office')} title={t('Product catalogue')}
        actions={<label className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4"><Search className="size-4 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Filter')} aria-label={t('Filter products')} className="bg-transparent outline-none w-40" /></label>}>
        {t('{n} synthetic products. Regular prices are editable (click a price). Stock flags roll up across all pilot stores.', { n: data.length })}
      </PageHeader>
      <ErrorBox error={err} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="p-3">{t('Product')}</th><th className="p-3">{t('Aisle')}</th><th className="p-3 text-right">{t('Regular')}</th><th className="p-3">{t('Allergens (verified)')}</th><th className="p-3">{t('Stock')}</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <FoodImg kind="products" k={p.key} category={p.category} group={p.swap_group || p.group} className="size-10 shrink-0" rounded="rounded-lg" />
                    <div><div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{t(p.category)} · {p.pack_label}</div></div>
                    <OriginChip origin={p.origin} />
                  </div>
                </td>
                <td className="p-3 text-muted">{p.aisle}</td>
                <td className="p-3 text-right">
                  <input defaultValue={p.regular_price.toFixed(2)} onBlur={(e) => setPrice(p, e.target.value)} aria-label={t('Regular price for {name}', { name: p.name })}
                    className="w-20 rounded-lg border border-transparent bg-transparent px-2 py-1 text-right num font-semibold hover:border-line focus:border-primary" />
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {p.allergens.map((a) => <Chip key={a} className="bg-danger-soft text-danger">{t(ALLERGEN_LABELS[a])}</Chip>)}
                    {p.pending_tags > 0 && <Chip className="bg-gold-soft text-gold">{t('{n} pending', { n: p.pending_tags })}</Chip>}
                    {!p.allergens.length && !p.pending_tags && <span className="text-muted">{t('none')}</span>}
                  </div>
                </td>
                <td className="p-3 text-xs">
                  {p.stores_out > 0 && <Chip className="bg-danger-soft text-danger">{t('Out at {n}', { n: p.stores_out })}</Chip>}{' '}
                  {p.stores_overstocked > 0 && <Chip>{t('Overstock at {n}', { n: p.stores_overstocked })}</Chip>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-xs text-muted">{t('Regular shelf prices in CAD. Each banner applies its own price level, for example +3% at Foodland.')}</p>
    </div>
  )
}
