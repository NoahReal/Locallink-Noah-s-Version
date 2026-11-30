import { ArrowLeft, Check, Clock, CreditCard, Info, ShoppingBag, Star, Store, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import { Button, Card, DealChip, ErrorBox, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money } from '../../lib/format'
import { t } from '../../lib/i18n'
import { motion } from 'motion/react'

// Pilot preview of the Voilà by Sobeys handoff. Nothing is ordered; it shows what the integration would do.
const SLOTS = ['Tomorrow 9–11 am', 'Tomorrow 4–6 pm', 'Thursday 10 am–12 pm', 'Thursday 6–8 pm']

/** A cart that fills up, item by item, as the page opens. */
function CartFill({ count }) {
  const shown = Math.min(count, 14)
  return (
    <div className="card flex items-center gap-4 p-4">
      <svg viewBox="0 0 120 90" className="h-20 w-28 shrink-0" aria-hidden>
        {[...Array(shown)].map((_, i) => {
          const col = i % 5, row = Math.floor(i / 5)
          return (
            <motion.rect key={i} x={28 + col * 13} y={46 - row * 11} width="11" height="10" rx="2"
              fill={['#e8473a', '#f2b632', '#5fb04a', '#4a90c8', '#c98b4d'][i % 5]} stroke="#2b2622" strokeWidth=".8"
              initial={{ y: -60, opacity: 0 }} animate={{ y: 46 - row * 11, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.25 + i * 0.07 }} />
          )
        })}
        <path d="M8 14 L22 14 L32 60 L96 60 L106 26 L26 26" fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="40" cy="74" r="7" fill="var(--primary)" /><circle cx="88" cy="74" r="7" fill="var(--primary)" />
      </svg>
      <div>
        <div className="font-serif text-2xl font-semibold num">{count} {t('items')}</div>
        <div className="text-sm text-muted">{t('added from your plan')}</div>
      </div>
    </div>
  )
}

/** A small delivery truck driving across on confirm. */
function TruckRun() {
  return (
    <div className="relative mx-auto h-16 w-full max-w-sm overflow-hidden" aria-hidden>
      <div className="absolute inset-x-0 bottom-2 h-px border-t-2 border-dashed border-line-strong" />
      <motion.svg viewBox="0 0 80 44" className="absolute bottom-2 h-12 w-[88px]" initial={{ x: -100 }} animate={{ x: [-100, 150, 150, 420] }}
        transition={{ duration: 1.8, times: [0, 0.45, 0.6, 1], ease: 'easeInOut' }}>
        <rect x="2" y="6" width="46" height="26" rx="4" fill="var(--accent)" />
        <path d="M48 14 L64 14 L74 24 L74 32 L48 32 Z" fill="var(--primary)" />
        <rect x="54" y="17" width="9" height="7" rx="1.5" fill="#dff1fb" />
        <text x="25" y="23" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="DM Sans, sans-serif">Voilà</text>
        <circle cx="16" cy="34" r="6" fill="#2b2622" /><circle cx="16" cy="34" r="2.4" fill="#ddd" />
        <circle cx="60" cy="34" r="6" fill="#2b2622" /><circle cx="60" cy="34" r="2.4" fill="#ddd" />
      </motion.svg>
    </div>
  )
}

export default function Voila() {
  const plan = useLoad(() => api('/plans/current'), [])
  const list = useLoad(() => (plan.data ? api(`/plans/${plan.data.id}/list`) : Promise.resolve(null)), [plan.data?.id])
  const [mode, setMode] = useState('pickup')
  const [slot, setSlot] = useState(SLOTS[1])
  const [placed, setPlaced] = useState(false)

  if (plan.loading || list.loading) return <Spinner label={t('Filling your cart…')} />
  if (plan.error || list.error) return <ErrorBox error={plan.error || list.error} />
  if (!list.data) return <p className="text-muted">{t('Plan your week first.')} <Link to="/plan" className="font-semibold text-primary">{t('Go to this week')}</Link></p>
  const L = list.data
  const items = L.groups.flatMap((g) => g.items)
  const fee = mode === 'delivery' ? 4.99 : 0
  const total = L.total + fee

  if (placed) {
    return (
      <Card className="anim-pop mx-auto max-w-xl p-8 text-center">
        <TruckRun />
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1, type: 'spring', stiffness: 500, damping: 15 }} className="mx-auto mt-2 grid size-14 place-items-center rounded-full bg-ok-soft text-ok"><Check className="size-7" /></motion.span>
        <h1 className="display mt-4 text-3xl">{t('Your cart is ready in Voilà')}</h1>
        <p className="mt-2 text-muted">{t('In the pilot, this is where your order would be confirmed for {slot}, with Scene+ points added automatically.', { slot: t(slot) })}</p>
        <p className="mt-4 rounded-lg bg-gold-soft px-4 py-3 text-sm text-gold">{t('Prototype preview: no order was placed and nothing was charged.')}</p>
        <div className="mt-6 flex justify-center gap-2"><Link to="/plan" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 font-semibold text-surface">{t('Back to my week')}</Link></div>
      </Card>
    )
  }

  return (
    <div>
      <Link to="/list" className="mb-4 inline-flex items-center gap-1 font-semibold text-primary"><ArrowLeft className="size-4" />{t('Back to my list')}</Link>
      <div className="mb-6 flex items-center gap-3 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-gold">
        <Info className="size-5 shrink-0" />{t('Pilot preview of the Voilà by Sobeys handoff. It shows the experience; it does not place a real order.')}
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px] [&>*]:min-w-0">
        <div>
          <div className="kicker">Voilà by Sobeys</div>
          <h1 className="display mt-2 text-4xl">{t('Your cart, filled from your plan')}</h1>
          <p className="mt-2 text-muted">{t('{n} items at this week’s prices from {store}.', { n: items.length, store: L.store.name.replace(' (Demo)', '') })}</p>
          <ul className="stagger mt-6 divide-y divide-line rounded-xl border border-line bg-surface">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                <FoodImg kind="products" k={it.product.key} category={it.product.category} group={it.product.swap_group} className="size-12 shrink-0" rounded="rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{it.product.name}</div>
                  <div className="text-xs text-muted">{it.packs} × {it.product.pack_label}</div>
                </div>
                <DealChip type={it.deal_type} />
                <div className="w-20 text-right font-semibold num">{money(it.line_total)}</div>
              </li>
            ))}
          </ul>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <Card className="p-5">
            <h2 className="font-serif text-xl font-semibold">{t('How do you want it?')}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[['pickup', Store, 'Pickup', 'Free'], ['delivery', Truck, 'Delivery', '$4.99']].map(([id, Icon, lbl, price]) => (
                <button key={id} onClick={() => setMode(id)} aria-pressed={mode === id}
                  className={`rounded-lg border p-3 text-left ${mode === id ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-line-strong'}`}>
                  <Icon className="size-5 text-primary" /><div className="mt-1 font-semibold">{t(lbl)}</div><div className="text-xs text-muted">{t(price)}</div>
                </button>
              ))}
            </div>
            <div className="mt-4 text-sm font-semibold">{t('Time')}</div>
            <div className="mt-2 grid gap-1.5">
              {SLOTS.map((s) => (
                <button key={s} onClick={() => setSlot(s)} aria-pressed={slot === s}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${slot === s ? 'border-primary bg-primary-soft' : 'border-line'}`}>
                  <Clock className="size-4 text-muted" />{t(s)}
                </button>
              ))}
            </div>
          </Card>
          <CartFill count={items.length} />
          <Card className="receipt p-5 text-sm">
            <div className="flex justify-between py-1"><span className="text-muted">{t('Items')}</span><span className="num">{money(L.total)}</span></div>
            <div className="flex justify-between py-1"><span className="text-muted">{mode === 'delivery' ? t('Delivery') : t('Pickup')}</span><span className="num">{fee ? money(fee) : t('Free')}</span></div>
            <div className="flex justify-between py-1 text-ok"><span>{t('Saved on deals')}</span><span className="num">-{money(L.savings)}</span></div>
            <div className="mt-2 flex justify-between border-t-2 border-ink pt-2 text-base font-semibold"><span>{t('Total')}</span><span className="num">{money(total)}</span></div>
            <div className="mt-3 flex items-center gap-2 text-muted"><Star className="size-4 text-gold" />{t('Scene+ card linked: ending 4821 (demo)')}</div>
            <div className="mt-1 flex items-center gap-2 text-muted"><CreditCard className="size-4" />{t('Payment handled by Voilà at checkout')}</div>
            <Button variant="accent" size="lg" className="mt-4 w-full" onClick={() => { setPlaced(true); window.scrollTo({ top: 0 }) }}><ShoppingBag className="size-4" />{t('Send to Voilà (preview)')}</Button>
          </Card>
        </aside>
      </div>
    </div>
  )
}
