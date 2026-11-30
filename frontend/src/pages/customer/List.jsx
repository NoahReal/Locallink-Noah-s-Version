import { AlertTriangle, CheckCircle2, Copy, Printer, Repeat2, ShoppingBag, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { BrandChip, Button, Card, Chip, DealChip, Empty, ErrorBox, Modal, OriginChip, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { label, money } from '../../lib/format'
import { t } from '../../lib/i18n'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { toast } from '../../lib/motion'

/** A ring that fills as an aisle's items go in the cart. */
function AisleRing({ done, total }) {
  const r = 11
  const c = 2 * Math.PI * r
  const full = total > 0 && done === total
  return (
    <span className="flex items-center gap-2 text-sm text-muted">
      <span className="num">{done}/{total}</span>
      <svg viewBox="0 0 28 28" className="size-7 -rotate-90" aria-hidden>
        <circle cx="14" cy="14" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="3" />
        <motion.circle cx="14" cy="14" r={r} fill="none" stroke={full ? 'var(--ok)' : 'var(--primary)'} strokeWidth="3" strokeLinecap="round"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - (total ? done / total : 0)) }} transition={{ type: 'spring', stiffness: 160, damping: 22 }} />
      </svg>
    </span>
  )
}

/** Expanding ring from a button, for "the store has been told". */
function Ripple() {
  return <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-lg border-2 border-danger"
    initial={{ scale: 1, opacity: 0.7 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
}

export default function List() {
  const plan = useLoad(() => api('/plans/current'), [])
  const list = useLoad(() => (plan.data ? api(`/plans/${plan.data.id}/list`) : Promise.resolve(null)), [plan.data?.id])
  const [swap, setSwap] = useState(null) // {item, subs, reported}
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)
  const [notified, setNotified] = useState({}) // item id -> ripple counter

  if (plan.loading || list.loading) return <Spinner label={t("Loading your list…")} />
  if (plan.error || list.error) return <ErrorBox error={plan.error || list.error} />
  if (!plan.data || !list.data) {
    return <Card><Empty icon={ShoppingCart} title={t("No list yet")}>{t("Build your week first.")} <Link className="text-primary font-semibold" to="/plan">{t("Go to my week")}</Link></Empty></Card>
  }
  const L = list.data
  const items = L.groups.flatMap((g) => g.items)
  const done = items.filter((i) => i.checked).length

  const toggle = async (it) => {
    if (!it.checked) toast(t('In the cart'))
    list.setData((d) => ({ ...d, groups: d.groups.map((g) => ({ ...g, items: g.items.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x)) })) }))
    try { await api(`/list/${it.id}`, { method: 'PATCH', body: { checked: !it.checked } }) } catch (e) { setErr(e); list.reload() }
  }
  const openSwap = async (it, missing) => {
    setBusy(it.id); setErr(null)
    try {
      if (missing) {
        const r = await api(`/list/${it.id}/missing`, { method: 'POST' })
        setNotified((n) => ({ ...n, [it.id]: (n[it.id] || 0) + 1 }))
        toast(t('Store notified'))
        setSwap({ item: it, subs: r.substitutes, reported: true })
      } else {
        setSwap({ item: it, subs: await api(`/list/${it.id}/substitutes`), reported: false })
      }
    } catch (e) { setErr(e) } finally { setBusy(null) }
  }
  const doSwap = async (pid) => {
    setBusy('swap')
    try { list.setData(await api(`/list/${swap.item.id}/swap`, { method: 'POST', body: { product_id: pid } })); setSwap(null); toast(t('Swapped')) }
    catch (e) { setErr(e) } finally { setBusy(null) }
  }

  return (
    <div>
      <Hub />
      <PageHeader eyebrow={L.store.name.replace(' (Demo)', '')} title={t("Shopping list")}
        actions={<>
          <Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" />{t("Print")}</Button>
          <Link to="/voila" className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-strong"><ShoppingBag className="size-4" />{t('Order with Voilà')}</Link>
        </>}>
        {t('Sorted in walking order by aisle. {n} items · {done} in the cart.', { n: items.length, done })}
      </PageHeader>
      <ErrorBox error={err} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <LayoutGroup>
        <div className="stagger space-y-5">
          {L.groups.map((g) => (
            <Card key={g.aisle} className="overflow-hidden">
              <div className="flex items-center justify-between bg-surface-2 px-5 py-3">
                <h2 className="font-serif text-lg font-semibold">{g.label}</h2>
                <AisleRing done={g.items.filter((i) => i.checked).length} total={g.items.length} />
              </div>
              <ul>
                <AnimatePresence initial={false}>
                {g.items.filter((it) => !it.checked).map((it) => (
                  <motion.li key={it.id} layoutId={`item-${it.id}`} layout="position" exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    className={`flex flex-wrap items-center gap-3 border-t px-4 py-3 transition-colors duration-300 sm:flex-nowrap ${notified[it.id] ? 'border-danger/30 bg-danger-soft' : 'border-line'}`}>
                    <label className="flex flex-1 min-w-0 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={it.checked} onChange={() => toggle(it)} className="size-5 accent-[var(--primary)]" aria-label={`Got ${it.product.name}`} />
                      <FoodImg kind="products" k={it.product.key} category={it.product.category} group={it.product.swap_group || it.product.group} className="size-12 shrink-0" rounded="rounded-lg" />
                      <span className="min-w-0">
                        <span className="relative block font-semibold">{it.packs > 1 ? `${it.packs} × ` : ''}{it.product.name}
                          {notified[it.id] && <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="ml-2 inline-flex items-center rounded-md bg-danger px-1.5 py-0.5 align-middle text-[0.7rem] font-bold text-white">{t('Store notified')}</motion.span>}
                        </span>
                        <span className="block text-sm text-muted">
                          {it.product.pack_label}
                          {it.swapped_from && <> · swapped from {it.swapped_from}</>}
                          {it.leftover_pct >= 40 && <> · {t('about {n}% left over for next week', { n: it.leftover_pct })}</>}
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
                        <button title={t("Swap for something else")} aria-label={`Swap ${it.product.name}`} onClick={() => openSwap(it, false)} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-surface-2"><Repeat2 className="size-4" /></button>
                        <button title={t("Shelf is empty")} aria-label={`Report ${it.product.name} out of stock`} onClick={() => openSwap(it, true)} disabled={busy === it.id}
                          className="relative grid size-9 place-items-center rounded-lg border border-line text-danger hover:bg-danger-soft">
                          <AlertTriangle className="size-4" />
                          <AnimatePresence>{notified[it.id] && <Ripple key={notified[it.id]} />}</AnimatePresence>
                        </button>
                      </div>
                    </div>
                  </motion.li>
                ))}
                </AnimatePresence>
                {g.items.every((it) => it.checked) && <li className="border-t border-line px-5 py-3 text-sm font-semibold text-ok">{t('Aisle done')}</li>}
              </ul>
            </Card>
          ))}
          {/* the cart: checked items land here */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between bg-primary-soft px-5 py-3">
              <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-primary"><ShoppingCart className="size-5" />{t('In the cart')}</h2>
              <AisleRing done={done} total={items.length} />
            </div>
            <ul>
              <AnimatePresence initial={false}>
              {items.filter((it) => it.checked).map((it) => (
                <motion.li key={it.id} layoutId={`item-${it.id}`} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className="flex items-center gap-3 border-t border-line px-4 py-2.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input type="checkbox" checked onChange={() => toggle(it)} className="size-5 accent-[var(--primary)]" aria-label={`Put back ${it.product.name}`} />
                    <FoodImg kind="products" k={it.product.key} category={it.product.category} group={it.product.swap_group || it.product.group} className="size-9 shrink-0" rounded="rounded-md" />
                    <span className="relative truncate text-muted">
                      {it.packs > 1 ? `${it.packs} × ` : ''}{it.product.name}
                      <motion.span aria-hidden className="absolute left-0 top-1/2 h-[2px] w-full origin-left bg-muted" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.3, delay: 0.15 }} />
                    </span>
                  </label>
                  <span className="num text-sm text-muted">{money(it.line_total)}</span>
                </motion.li>
              ))}
              </AnimatePresence>
              {done === 0 && <li className="border-t border-line px-5 py-4 text-sm text-muted">{t('Tick items as you shop and they gather here.')}</li>}
            </ul>
          </Card>
        </div>
        </LayoutGroup>

        <aside className="space-y-4 lg:sticky lg:top-20 self-start">
          <Card className="p-5">
            <div className="kicker">{t("Total")}</div>
            <div className="mt-1 font-serif text-5xl font-semibold num">{money(L.total)}</div>
            <div className="text-sm text-muted">{t('Regular price')} {money(L.regular_total)}</div>
            <div className="mt-3 rounded-xl bg-ok-soft px-4 py-3 font-semibold text-ok">{t('You save {x} this week', { x: money(L.savings) })}</div>
            <div className="mt-3 text-sm text-muted">{t('Budget')} {money(L.budget)} · {L.total <= L.budget ? t('{x} to spare', { x: money(L.budget - L.total) }) : t('{x} over', { x: money(L.total - L.budget) })}</div>
          </Card>
          {L.pantry.length > 0 && (
            <Card className="p-5">
              <div className="font-bold">{t("Already at home")}</div>
              <p className="text-sm text-muted mt-1">{t("Not on this list because you said you have them:")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{L.pantry.map((p) => <Chip key={p}>{label(p)}</Chip>)}</div>
            </Card>
          )}
          <Card className="p-5 text-sm text-muted">
            <b className="text-ink">{t("Shelf empty?")}</b> {t("Tap the warning icon. We'll show recipe-safe swaps with their aisle, and quietly let the store team know. No personal data is sent.")}</Card>
        </aside>
      </div>

      <Modal open={!!swap} onClose={() => setSwap(null)} title={swap?.reported ? 'Thanks, the store team has been told' : `Swap ${swap?.item.product.name}`}>
        {swap && (
          <div>
            {swap.reported && <p className="mb-4 flex items-start gap-2 text-sm text-muted"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />{t("An anonymous \"shelf empty\" signal went to the restock queue. Here are swaps that keep your recipe and allergy settings safe:")}</p>}
            {swap.subs.length === 0 ? <p className="text-muted">{t("No safe alternative in this store right now. Skip it, or ask a teammate to check the backroom.")}</p> : (
              <ul className="space-y-2">
                {swap.subs.map((s) => (
                  <li key={s.product_id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <FoodImg kind="products" k={s.key} category={s.category} group={s.swap_group || s.group} className="size-12 shrink-0" rounded="rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{s.name}</div>
                      <div className="text-sm text-muted">{s.aisle_label}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <DealChip type={s.deal_type} /><OriginChip origin={s.origin} />
                        {s.price_parity ? <Chip className="bg-ok-soft text-ok">{t("Same price or less")}</Chip> : <Chip className="bg-gold-soft text-gold">+{money(s.delta)}</Chip>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold num">{money(s.unit_price)}</div>
                      <Button size="sm" className="mt-1" busy={busy === 'swap'} onClick={() => doSwap(s.product_id)}>{t("Use this")}</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

    </div>
  )
}
