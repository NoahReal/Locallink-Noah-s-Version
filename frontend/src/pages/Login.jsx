import { ArrowRight, HeartHandshake, Loader2, PlayCircle, ShieldCheck, Store, User } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStartTour } from '../components/DemoTour'
import { Button, Card, ErrorBox } from '../components/ui'
import { APP_NAME } from '../config'
import { api } from '../lib/api'
import { homeFor, useApp, useLoad } from '../lib/app'
import { t } from '../lib/i18n'

const ROLE_ICON = { customer: User, teammate: HeartHandshake, admin: Store }
const ROLE_TITLE = { customer: 'Shopper accounts', teammate: 'Store teammate', admin: 'Head office admin' }

export default function Login() {
  const { login, guest, demoSignIn } = useApp()
  const tour = useStartTour()
  const nav = useNavigate()
  const loc = useLocation()
  const demo = useLoad(() => api('/auth/demo-accounts'), [])
  const expired = new URLSearchParams(loc.search).has('expired')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)

  const done = (m) => nav(loc.state?.from && m.role === 'customer' ? loc.state.from : homeFor(m), { replace: true })

  // Demo sign-in: any email and password work, and neither leaves the browser. Only a demo persona's
  // published email and password (listed on the right) sign in to that persona.
  const submit = async (e) => {
    e.preventDefault(); setErr(null); setBusy('form')
    try {
      const email = form.email.trim().toLowerCase()
      const persona = (demo.data || []).find((a) => a.email === email && a.password === form.password)
      if (persona) done(await login(persona.email, persona.password))
      else {
        await demoSignIn(form.name)
        setForm({ name: '', email: '', password: '' })
        nav('/setup', { replace: true })
      }
    } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }

  const quick = async (a) => {
    setErr(null); setBusy(a.email)
    try { done(await login(a.email, a.password)) } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }

  const asGuest = async () => {
    setErr(null); setBusy('guest')
    try { await guest(); nav('/plan', { replace: true }) } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }

  const groups = ['customer', 'teammate', 'admin'].map((r) => [r, (demo.data || []).filter((a) => a.role === r)])

  return (
    <div>
    {expired && (
      <div role="status" className="anim-fade mb-6 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-gold">
        {t('Your session ended because the demo restarted. Pick an account below or continue as a guest to carry on.')}
      </div>
    )}
    {/* fastest way in: no account, no typing */}
    <section className="mb-10 grid gap-6 rounded-2xl bg-primary p-6 text-surface sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
      <div>
        <div className="font-serif italic opacity-80">{t("No account needed")}</div>
        <h1 className="display mt-2 text-3xl sm:text-4xl">{t("See it working in under two minutes.")}</h1>
        <p className="mt-2 max-w-xl opacity-85">{t("Continue as a guest to get a ready-made week for a Halifax family of four, or take the guided tour through the shopper, store-team and head-office views.")}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
        <button onClick={tour.start} disabled={tour.busy || !!busy}
          className="inline-flex h-14 sm:flex-1 lg:flex-none items-center justify-center gap-2 rounded-lg bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong disabled:opacity-60">
          {tour.busy ? <Loader2 className="size-5 animate-spin" /> : <PlayCircle className="size-5" />} {t('Take the 2-minute tour')}
        </button>
        <button onClick={asGuest} disabled={tour.busy || !!busy}
          className="inline-flex h-14 sm:flex-1 lg:flex-none items-center justify-center gap-2 rounded-lg border border-white/30 px-6 text-lg font-semibold hover:bg-white/10 disabled:opacity-60">
          {busy === 'guest' ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" />} {t('Continue as guest')}
        </button>
      </div>
    </section>
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] items-start">
      <Card className="p-6 sm:p-8">
        <div className="kicker">{t('Sign in')}</div>
        <h1 className="display mt-2 text-4xl">{t('Sign in to {app}', { app: APP_NAME })}</h1>
        <p className="mt-1 font-serif italic text-muted">{t('by Sobeys · demo sign-in')}</p>
        <div className="mt-4 flex gap-2.5 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>{t('This is a demo. Any email and password will work, and neither is sent or saved. You get a fresh account that starts with the 10 questions and is deleted after a day.')}</span>
        </div>
        <form onSubmit={submit} className="mt-5 space-y-4" autoComplete="off">
          <label className="block"><span className="text-sm font-semibold">{t('First name')} <span className="font-normal text-muted">{t('(optional)')}</span></span>
            <input value={form.name} maxLength={40} autoComplete="off" onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
          </label>
          <label className="block"><span className="text-sm font-semibold">{t('Email')}</span>
            <input required type="email" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
          </label>
          <label className="block"><span className="text-sm font-semibold">{t('Password')}</span>
            <input required type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
          </label>
          <ErrorBox error={err} />
          <Button type="submit" size="lg" className="w-full" busy={busy === 'form'}>{t('Sign in')}</Button>
        </form>
      </Card>

      <div>
        <div className="kicker">{t("Demo mode")}</div>
        <h2 className="display mt-2 text-3xl">{t("One tap into any persona")}</h2>
        <p className="text-muted mt-1">{t("Each account is seeded with synthetic data so the pitch flows without typing.")}</p>
        <div className="mt-5 space-y-5">
          {groups.map(([role, list]) => list.length > 0 && (
            <div key={role}>
              <div className="flex items-center gap-2 font-bold text-sm text-muted mb-2">
                {(() => { const I = ROLE_ICON[role]; return <I className="size-4" /> })()} {t(ROLE_TITLE[role])}
              </div>
              <div className="stagger grid gap-2 sm:grid-cols-2">
                {list.map((a) => (
                  <button key={a.email} onClick={() => quick(a)} disabled={!!busy}
                    className="card lift p-4 text-left hover:border-primary disabled:opacity-60">
                    <div className="font-bold">{a.label}</div>
                    <div className="text-sm text-muted mt-0.5">{a.note}</div>
                    <div className="text-xs text-muted mt-2 font-mono">{a.email} / {a.password}</div>
                    {busy === a.email && <div className="text-xs text-primary mt-1">{t("Signing in…")}</div>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  )
}
