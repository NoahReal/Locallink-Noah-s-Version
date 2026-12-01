import { Clock, Zap } from 'lucide-react'
import { useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Button, Card, Chip, Empty, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money, timeLeft } from '../../lib/format'
import { StorePicker, useStoreParam } from './common'
import { t } from '../../lib/i18n'

export default function Markdowns() {
  const { qs, sid, setSid, isAdmin } = useStoreParam()
  const { data, loading, error, reload } = useLoad(() => api(`/team/markdowns${qs}`), [qs])
  const [form, setForm] = useState({ product_id: '', pct_off: 40, qty: 6, until: 'tonight' })
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [ok, setOk] = useState(null)

  const create = async (e) => {
    e.preventDefault(); setBusy('create'); setErr(null); setOk(null)
    try {
      await api(`/team/markdowns${qs}`, { method: 'POST', body: { ...form, product_id: +form.product_id } })
      setOk(t('Markdown is live. Shoppers at this store will see it in "Tonight" and new plans.')); reload()
    } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }
  const end = async (id) => {
    setBusy(id)
    try { await api(`/team/markdowns/${id}${qs}`, { method: 'DELETE' }); reload() } catch (e) { setErr(e) } finally { setBusy(null) }
  }

  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const product = data.perishables.find((p) => p.id === +form.product_id)
  return (
    <div>
      <PageHeader eyebrow={data.store.name.replace(' (Demo)', '')} title={t('Enjoy Tonight markdowns')} actions={isAdmin && <StorePicker sid={sid} setSid={setSid} />}>
        {t("Post a same-day markdown in seconds. It shows up instantly in shoppers' \"What can I make tonight?\" page with matching recipes.")}
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="p-5 self-start">
          <h2 className="font-serif text-xl font-semibold flex items-center gap-2"><Zap className="size-5 text-danger" />{t('New markdown')}</h2>
          <form onSubmit={create} className="mt-4 space-y-4">
            <label className="block"><span className="text-sm font-semibold">{t('Product')}</span>
              <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                <option value="" disabled>{t('Choose a fresh item…')}</option>
                {data.perishables.map((p) => <option key={p.id} value={p.id}>{p.name} ({money(p.regular_price)})</option>)}
              </select>
            </label>
            <div>
              <span className="text-sm font-semibold">{t('Discount')}</span>
              <div className="mt-1 grid grid-cols-4 gap-2">
                {[30, 40, 50, 60].map((p) => (
                  <button type="button" key={p} onClick={() => setForm({ ...form, pct_off: p })} aria-pressed={form.pct_off === p}
                    className={`h-11 rounded-xl border-2 font-bold ${form.pct_off === p ? 'border-danger bg-danger-soft text-danger' : 'border-line'}`}>{p}%</button>
                ))}
              </div>
              {product && <p className="mt-2 text-sm text-muted">{t('New price')} <b className="text-ink">{money(product.regular_price * (1 - form.pct_off / 100))}</b></p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="text-sm font-semibold">{t('Units')}</span>
                <input type="number" min={1} max={99} value={form.qty} onChange={(e) => setForm({ ...form, qty: +e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3" />
              </label>
              <label className="block"><span className="text-sm font-semibold">{t('Until')}</span>
                <select value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                  <option value="tonight">{t('Close tonight')}</option><option value="tomorrow">{t('Close tomorrow')}</option>
                </select>
              </label>
            </div>
            <ErrorBox error={err} />
            {ok && <p className="text-sm font-semibold text-ok">{ok}</p>}
            <Button type="submit" variant="accent" className="w-full" busy={busy === 'create'}>{t('Post markdown')}</Button>
          </form>
        </Card>
        <div>
          <h2 className="font-serif text-xl font-semibold mb-3">{t('Live now ({n})', { n: data.markdowns.length })}</h2>
          {data.markdowns.length === 0 ? <Card><Empty icon={Zap} title={t('No markdowns live')}>{t('Post one to move fresh stock tonight.')}</Empty></Card> : (
            <div className="stagger grid gap-3 sm:grid-cols-2">
              {data.markdowns.map((m) => (
                <Card key={m.id} className="flex items-center gap-3 p-3">
                  <FoodImg kind="products" k={m.product.key} category={m.product.category} group={m.product.swap_group || m.product.group} className="size-14 shrink-0" rounded="rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{m.product.name}</div>
                    <div className="text-sm"><b className="num">{money(m.deal_price)}</b> <span className="text-muted line-through num">{money(m.regular_price)}</span></div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Chip className="bg-danger-soft text-danger">{t('{n}% off', { n: m.pct_off })}</Chip>
                      <Chip><Clock className="size-3" />{timeLeft(m.ends_at)}</Chip>
                      {m.qty_available && <Chip>{t('{n} units', { n: m.qty_available })}</Chip>}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" busy={busy === m.id} onClick={() => end(m.id)}>{t('End')}</Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
