import { ArrowLeft, ArrowRight, Loader2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { t } from '../lib/i18n'

/**
 * The 2-minute presenter tour: five stops across all three roles, with one talking point each.
 * It signs in as whichever role a stop needs (a fresh guest for the shopper stops, the demo
 * teammate and admin accounts for the store and head-office stops), so it never needs typing.
 */
export const TOUR = [
  { path: '/plan', role: 'shopper', title: 'A week, planned for one family',
    say: "A Halifax family of four with a peanut allergy. Five dinners from this week's Sobeys deals, under budget, and each one says why it was picked." },
  { path: '/list', role: 'shopper', title: 'One list, in aisle order',
    say: 'Deal prices, Compliments products and local picks. If a shelf is empty, tap the warning icon for a safe swap. That also alerts the store.' },
  { path: '/tonight', role: 'shopper', title: "Tonight's markdowns become dinner",
    say: 'Same-day Enjoy Tonight markdowns are matched to quick recipes this family can safely eat, which turns shrink into sales.' },
  { path: '/team', role: 'teammate', title: 'The store team sees the gaps',
    say: "Shoppers' empty-shelf taps become a ranked restock queue. Planned demand shows what to pull from the backroom before it runs out." },
  { path: '/admin', role: 'admin', title: 'Head office sees the results',
    say: 'Savings delivered, markdown units rescued, local share and budget fit, all aggregated so no household is identifiable.' },
]

async function becomeRole(role, { me, guest, login }) {
  if (role === 'shopper') {
    if (me?.role === 'customer') return
    return guest()
  }
  if (me?.role === role) return
  const accounts = await api('/auth/demo-accounts')
  const a = accounts.find((x) => x.role === role)
  return login(a.email, a.password)
}

/** Hook used by the "Take the 2-minute tour" buttons. */
export function useStartTour() {
  const app = useApp()
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const start = async () => {
    setBusy(true)
    try {
      await app.guest()
      app.setTourStep(0)
      nav(TOUR[0].path)
    } finally { setBusy(false) }
  }
  return { start, busy }
}

export default function DemoTour() {
  const app = useApp()
  const { tourStep, setTourStep } = app
  const nav = useNavigate()
  const loc = useLocation()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (tourStep == null) return
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select')) return
      if (e.key === 'ArrowRight') go(tourStep + 1)
      if (e.key === 'ArrowLeft') go(tourStep - 1)
      if (e.key === 'Escape') setTourStep(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // re-bind each render so `go` sees current state

  if (tourStep == null || !TOUR[tourStep]) return null
  const stop = TOUR[tourStep]
  const last = tourStep === TOUR.length - 1

  async function go(i) {
    if (i < 0 || busy) return
    if (i >= TOUR.length) { setTourStep(null); return }
    setBusy(true); setErr(null)
    try {
      await becomeRole(TOUR[i].role, app)
      setTourStep(i)
      nav(TOUR[i].path)
      window.scrollTo({ top: 0 })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const offPath = loc.pathname !== stop.path

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-[1500] p-3 sm:p-4" role="region" aria-label={t("Demo tour")}>
      <div className="anim-rise mx-auto max-w-4xl rounded-xl border border-line-strong bg-primary text-surface shadow-2xl">
        <div className="flex h-1 overflow-hidden rounded-t-xl bg-white/15" aria-hidden>
          <div className="bg-accent transition-[width] duration-500 ease-out" style={{ width: `${((tourStep + 1) / TOUR.length) * 100}%` }} />
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-75">
              Tour · {tourStep + 1} of {TOUR.length}
              <span className="font-serif normal-case italic tracking-normal">{stop.role === 'shopper' ? 'as a shopper' : stop.role === 'teammate' ? 'as a store teammate' : 'as head office'}</span>
            </div>
            <div key={tourStep} className="anim-fade">
              <div className="mt-1 font-serif text-lg font-semibold leading-snug">{t(stop.title)}</div>
              <p className="mt-0.5 text-sm leading-relaxed opacity-85">{t(stop.say)}</p>
            </div>
            {err && <p className="mt-1 text-sm text-[#ffd2c6]">{err}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {offPath && !busy && (
              <button onClick={() => go(tourStep)} className="rounded-lg px-3 py-2 text-sm font-semibold underline underline-offset-4 opacity-90 hover:opacity-100">{t("Back to this stop")}</button>
            )}
            <button onClick={() => go(tourStep - 1)} disabled={tourStep === 0 || busy} aria-label={t("Previous stop")}
              className="grid size-10 place-items-center rounded-lg border border-white/25 hover:bg-white/10 disabled:opacity-30"><ArrowLeft className="size-4" /></button>
            <button onClick={() => go(tourStep + 1)} disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-strong">
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {last ? 'Finish' : 'Next'} {!busy && !last && <ArrowRight className="size-4" />}
            </button>
            <button onClick={() => setTourStep(null)} aria-label={t("End tour")} className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><X className="size-4" /></button>
          </div>
        </div>
      </div>
    </div>
  )
}
