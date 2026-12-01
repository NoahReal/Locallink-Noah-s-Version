import { Plus, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Card, DealChip, ErrorBox, Modal, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money, timeLeft } from '../../lib/format'
import { t } from '../../lib/i18n'

const SAMPLE = `product_key,type,deal_price,banner,scene_points,days
salmon,flyer,10.99,Sobeys,0,7
blueberries,scene_plus,6.49,Sobeys,300,7
haddock,flyer,9.49,Foodland,0,7`

export default function AdminDeals() {
  const deals = useLoad(() => api('/admin/deals'), [])
  const products = useLoad(() => api('/admin/products'), [])
  const [type, setType] = useState('all')
  const [open, setOpen] = useState(null) // 'new' | 'csv'
  const [form, setForm] = useState({ product_id: '', type: 'flyer', deal_price: '', banner: 'Sobeys', scene_points: 0, days: 7 })
  const [csv, setCsv] = useState(SAMPLE)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const rows = useMemo(() => (deals.data || []).filter((d) => type === 'all' || d.type === type), [deals.data, type])
  const prod = (products.data || []).find((p) => p.id === +form.product_id)

  const save = async (e) => {
    e.preventDefault(); setBusy('save'); setErr(null)
    try {
      await api('/admin/deals', { method: 'POST', body: { ...form, product_id: +form.product_id, deal_price: +form.deal_price, scene_points: +form.scene_points, days: +form.days } })
      setOpen(null); deals.reload()
    } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }
  const importCsv = async () => {
    setBusy('csv'); setErr(null)
    try { setResult(await api('/admin/deals/import', { method: 'POST', text: csv })); deals.reload() } catch (e) { setErr(e) } finally { setBusy(null) }
  }
  const remove = async (id) => {
    setBusy(id)
    try { await api(`/admin/deals/${id}`, { method: 'DELETE' }); deals.setData((d) => d.filter((x) => x.id !== id)) } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (deals.loading) return <Spinner />
  return (
    <div>
      <PageHeader eyebrow={t('Head office')} title={t('Deals')}
        actions={<><Button variant="ghost" onClick={() => { setResult(null); setOpen('csv') }}><Upload className="size-4" />{t('Import flyer CSV')}</Button><Button onClick={() => setOpen('new')}><Plus className="size-4" />{t('New deal')}</Button></>}>
        {t('Everything the planner can use this week. A real pilot would replace the CSV import with the flyer and Scene+ offer feeds.')}
      </PageHeader>
      <div role="tablist" className="inline-flex rounded-lg bg-surface-2 p-1 mb-4">
        {[['all', 'All'], ['flyer', 'Flyer'], ['scene_plus', 'Scene+'], ['markdown', 'Markdowns']].map(([id, l]) => (
          <button key={id} role="tab" aria-selected={type === id} onClick={() => setType(id)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${type === id ? 'bg-surface shadow' : 'text-muted'}`}>
            {t(l)} <span className="text-muted">{(deals.data || []).filter((d) => id === 'all' || d.type === id).length}</span>
          </button>
        ))}
      </div>
      <ErrorBox error={err || deals.error} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="p-3">{t('Product')}</th><th className="p-3">{t('Type')}</th><th className="p-3">{t('Where')}</th><th className="p-3 text-right">{t('Price')}</th><th className="p-3 text-right">{t('Off')}</th><th className="p-3">{t('Ends')}</th><th className="p-3">{t('By')}</th><th className="p-3" /></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-line">
                <td className="p-3 font-semibold">{d.product.name}</td>
                <td className="p-3"><DealChip type={d.type} /></td>
                <td className="p-3 text-muted">{d.store_name?.replace(' (Demo)', '') || t('All {banner}', { banner: d.banner })}</td>
                <td className="p-3 text-right num font-bold">{money(d.deal_price)}{d.scene_points > 0 && <span className="text-gold font-normal"> {t('+{n} pts', { n: d.scene_points })}</span>}</td>
                <td className="p-3 text-right num">{t('{n}%', { n: d.pct_off })}</td>
                <td className="p-3 text-muted">{timeLeft(d.ends_at)}</td>
                <td className="p-3 text-muted text-xs">{d.created_by === 'seed' ? t('synthetic feed') : d.created_by}</td>
                <td className="p-3"><button aria-label={t('Delete deal')} disabled={busy === d.id} onClick={() => remove(d.id)} className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger"><Trash2 className="size-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={open === 'new'} onClose={() => setOpen(null)} title={t('New deal')}>
        <form onSubmit={save} className="space-y-4">
          <label className="block"><span className="text-sm font-semibold">{t('Product')}</span>
            <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
              <option value="" disabled>{t('Choose…')}</option>
              {(products.data || []).map((p) => <option key={p.id} value={p.id}>{p.name} ({money(p.regular_price)})</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="text-sm font-semibold">{t('Type')}</span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                <option value="flyer">{t('Flyer')}</option><option value="scene_plus">{t('Scene+ offer')}</option>
              </select>
            </label>
            <label className="block"><span className="text-sm font-semibold">{t('Banner')}</span>
              <select value={form.banner} onChange={(e) => setForm({ ...form, banner: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                <option>Sobeys</option><option>Foodland</option>
              </select>
            </label>
            <label className="block"><span className="text-sm font-semibold">{t('Deal price')}</span>
              <input required type="number" step="0.01" min="0.01" value={form.deal_price} onChange={(e) => setForm({ ...form, deal_price: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3" />
            </label>
            <label className="block"><span className="text-sm font-semibold">{t('Scene+ bonus pts')}</span>
              <input type="number" min="0" step="50" value={form.scene_points} onChange={(e) => setForm({ ...form, scene_points: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3" />
            </label>
          </div>
          {prod && form.deal_price && <p className="text-sm text-muted">{t('{n}% off regular {x}. Prices above regular are refused (price-parity promise).', { n: Math.round((1 - form.deal_price / prod.regular_price) * 100), x: money(prod.regular_price) })}</p>}
          <ErrorBox error={err} />
          <Button type="submit" className="w-full" busy={busy === 'save'}>{t('Publish deal')}</Button>
        </form>
      </Modal>

      <Modal open={open === 'csv'} onClose={() => setOpen(null)} title={t('Import a flyer (CSV)')} wide>
        <p className="text-sm text-muted mb-2">{t('Columns:')} <code>product_key,type,deal_price,banner,scene_points,days</code>. {t('Bad rows are skipped and reported.')}</p>
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={8} aria-label="CSV" className="w-full rounded-xl border border-line bg-surface-2 p-3 font-mono text-sm" />
        <div className="mt-3 flex items-center gap-3">
          <Button busy={busy === 'csv'} onClick={importCsv}><Upload className="size-4" />{t('Import')}</Button>
          {result && <span className="text-sm"><b className="text-ok">{t('{n} imported', { n: result.created })}</b>{result.errors.length > 0 && <span className="text-danger"> · {t('{n} skipped', { n: result.errors.length })}</span>}</span>}
        </div>
        {result?.errors.length > 0 && <ul className="mt-3 text-sm text-danger list-disc pl-5">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      </Modal>
    </div>
  )
}
