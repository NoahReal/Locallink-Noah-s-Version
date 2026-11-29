import { AlertTriangle, CheckCircle2, Copy, Printer, Repeat2, ShoppingBag, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { BrandChip, Button, Card, Chip, DealChip, Empty, ErrorBox, Modal, OriginChip, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { label, money } from '../../lib/format'

export default function List() {
  const plan = useLoad(() => api('/plans/current'), [])
  const list = useLoad(() => (plan.data ? api(`/plans/${plan.data.id}/list`) : Promise.resolve(null)), [plan.data?.id])
  const [swap, setSwap] = useState(null) // {item, subs, reported}
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [voila, setVoila] = useState(false)
  const [copied, setCopied] = useState(false)

  if (plan.loading || list.loading) return <Spinner label="Loading your list…" />
  if (plan.error || list.error) return <ErrorBox error={plan.error || list.error} />
  if (!plan.data || !list.data) {
    return <Card><Empty icon={ShoppingCart} title="No list yet">Build your week first. <Link className="text-primary font-semibold" to="/plan">Go to my week</Link></Empty></Card>
  }
  const L = list.data
  const items = L.groups.flatMap((g) => g.items)
  const done = items.filter((i) => i.checked).length

  const toggle = async (it) => {
    list.setData((d) => ({ ...d, groups: d.groups.map((g) => ({ ...g, items: g.items.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x)) })) }))
    try { await api(`/list/${it.id}`, { method: 'PATCH', body: { checked: !it.checked } }) } catch (e) { setErr(e); list.reload() }
  }
  const openSwap = async (it, missing) => {
    setBusy(it.id); setErr(null)
    try {
      if (missing) {
        const r = await api(`/list/${it.id}/missing`, { method: 'POST' })
        setSwap({ item: it, subs: r.substitutes, reported: true })
      } else {
        setSwap({ item: it, subs: await api(`/list/${it.id}/substitutes`), reported: false })
      }
    } catch (e) { setErr(e) } finally { setBusy(null) }
  }
  const doSwap = async (pid) => {
    setBusy('swap')
    try { list.setData(await api(`/list/${swap.item.id}/swap`, { method: 'POST', body: { product_id: pid } })); setSwap(null) }
    catch (e) { setErr(e) } finally { setBusy(null) }
  }

  const asText = () => L.groups.map((g) => `${g.label}\n${g.items.map((i) => `  [ ] ${i.packs > 1 ? `${i.packs} x ` : ''}${i.product.name} (${money(i.line_total)})`).join('\n')}`).join('\n\n')
  const copyList = async () => {
    try { await navigator.clipboard.writeText(asText()); setCopied(true) } catch { setCopied(false) }
  }

  return (
    <div>
      <Hub />
      <PageHeader eyebrow={L.store.name.replace(' (Demo)', '')} title="Shopping list"
        actions={<>
          <Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" />Print</Button>
          <Button variant="accent" onClick={() => setVoila(true)}><ShoppingBag className="size-4" />Order with Voilà</Button>
        </>}>
        Sorted in walking order by aisle. {items.length} items · {done} in the cart.
      </PageHeader>
      <ErrorBox error={err} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="stagger space-y-5">
          {L.groups.map((g) => (
            <Card key={g.aisle} className="overflow-hidden">
              <div className="flex items-center justify-between bg-surface-2 px-5 py-3">
                <h2 className="font-serif text-lg font-semibold">{g.label}</h2>
                <span className="text-sm text-muted">{g.items.filter((i) => i.checked).length}/{g.items.length}</span>
              </div>
              <ul>
                {g.items.map((it) => (
                  <li key={it.id} className={`flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 sm:flex-nowrap ${it.checked ? 'opacity-55' : ''}`}>
                    <label className="flex flex-1 min-w-0 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={it.checked} onChange={() => toggle(it)} className="size-5 accent-[var(--primary)]" aria-label={`Got ${it.product.name}`} />
                      <FoodImg kind="products" k={it.product.key} category={it.product.category} group={it.product.swap_group || it.product.group} className="size-12 shrink-0" rounded="rounded-lg" />
                      <span className="min-w-0">
                        <span className={`block font-semibold ${it.checked ? 'line-through' : ''}`}>{it.packs > 1 ? `${it.packs} × ` : ''}{it.product.name}</span>
                        <span className="block text-sm text-muted">
                          {it.product.pack_label}
                          {it.swapped_from && <> · swapped from {it.swapped_from}</>}
                          {it.leftover_pct >= 40 && <> · about {it.leftover_pct}% left over for next week</>}
                        </span>
                        <span className="mt-1 flex flex-wrap gap-1"><DealChip type={it.deal_type} /><BrandChip brand={it.product.brand} /><OriginChip origin={it.product.origin} /></span>
                      </span>
                    </label>
                    <div className="ml-auto flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-bold num">{money(it.line_total)}</div>
                        {it.deal_type && it.regular_price > it.unit_price && <div className="text-xs text-muted line-through num">{money(it.regular_price * it.packs)}</div>}
                      </div>
                      <div className="flex gap-1 no-print">
                        <button title="Swap for something else" aria-label={`Swap ${it.product.name}`} onClick={() => openSwap(it, false)} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-surface-2"><Repeat2 className="size-4" /></button>
                        <button title="Shelf is empty" aria-label={`Report ${it.product.name} out of stock`} onClick={() => openSwap(it, true)} disabled={busy === it.id}
                          className="grid size-9 place-items-center rounded-lg border border-line text-danger hover:bg-danger-soft"><AlertTriangle className="size-4" /></button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 self-start">
          <Card className="p-5">
            <div className="kicker">Total</div>
            <div className="mt-1 font-serif text-5xl font-semibold num">{money(L.total)}</div>
            <div className="text-sm text-muted">Regular price {money(L.regular_total)}</div>
            <div className="mt-3 rounded-xl bg-ok-soft px-4 py-3 font-semibold text-ok">You save {money(L.savings)} this week</div>
            <div className="mt-3 text-sm text-muted">Budget {money(L.budget)} · {L.total <= L.budget ? `${money(L.budget - L.total)} to spare` : `${money(L.total - L.budget)} over`}</div>
          </Card>
          {L.pantry.length > 0 && (
            <Card className="p-5">
              <div className="font-bold">Already at home</div>
              <p className="text-sm text-muted mt-1">Not on this list because you said you have them:</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{L.pantry.map((p) => <Chip key={p}>{label(p)}</Chip>)}</div>
            </Card>
          )}
          <Card className="p-5 text-sm text-muted">
            <b className="text-ink">Shelf empty?</b> Tap the warning icon. We'll show recipe-safe swaps with their aisle, and quietly let the store team know. No personal data is sent.
          </Card>
        </aside>
      </div>

      <Modal open={!!swap} onClose={() => setSwap(null)} title={swap?.reported ? 'Thanks, the store team has been told' : `Swap ${swap?.item.product.name}`}>
        {swap && (
          <div>
            {swap.reported && <p className="mb-4 flex items-start gap-2 text-sm text-muted"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />An anonymous "shelf empty" signal went to the restock queue. Here are swaps that keep your recipe and allergy settings safe:</p>}
            {swap.subs.length === 0 ? <p className="text-muted">No safe alternative in this store right now. Skip it, or ask a teammate to check the backroom.</p> : (
              <ul className="space-y-2">
                {swap.subs.map((s) => (
                  <li key={s.product_id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <FoodImg kind="products" k={s.key} category={s.category} group={s.swap_group || s.group} className="size-12 shrink-0" rounded="rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{s.name}</div>
                      <div className="text-sm text-muted">{s.aisle_label}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <DealChip type={s.deal_type} /><OriginChip origin={s.origin} />
                        {s.price_parity ? <Chip className="bg-ok-soft text-ok">Same price or less</Chip> : <Chip className="bg-gold-soft text-gold">+{money(s.delta)}</Chip>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold num">{money(s.unit_price)}</div>
                      <Button size="sm" className="mt-1" busy={busy === 'swap'} onClick={() => doSwap(s.product_id)}>Use this</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      <Modal open={voila} onClose={() => { setVoila(false); setCopied(false) }} title="Order with Voilà by Sobeys">
        <p className="leading-relaxed">
          In the pilot, this button sends your whole list ({items.length} items, {money(L.total)}) straight into your
          <b> Voilà by Sobeys</b> cart, with this week's deal prices and your Scene+ card attached, ready for delivery or pickup.
        </p>
        <div className="mt-4 rounded-lg border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-gold">
          This prototype isn't connected to Voilà yet, so no order is placed. You can copy the list or print it for now.
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={copyList}><Copy className="size-4" />{copied ? 'Copied' : 'Copy list'}</Button>
          <Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" />Print</Button>
        </div>
      </Modal>
    </div>
  )
}
