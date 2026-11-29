import { HeartHandshake, Store, User } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorBox } from '../components/ui'
import { APP_NAME } from '../config'
import { api } from '../lib/api'
import { homeFor, useApp, useLoad } from '../lib/app'

const ROLE_ICON = { customer: User, teammate: HeartHandshake, admin: Store }
const ROLE_TITLE = { customer: 'Shopper accounts', teammate: 'Store teammate', admin: 'Head office admin' }

export default function Login() {
  const { login, refresh } = useApp()
  const nav = useNavigate()
  const loc = useLocation()
  const demo = useLoad(() => api('/auth/demo-accounts'), [])
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)

  const done = (m) => nav(loc.state?.from && m.role === 'customer' ? loc.state.from : homeFor(m), { replace: true })

  const submit = async (e) => {
    e.preventDefault(); setErr(null); setBusy('form')
    try {
      if (mode === 'login') done(await login(form.email, form.password))
      else {
        await api('/auth/register', { method: 'POST', body: form })
        await refresh(); nav('/setup', { replace: true })
      }
    } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }

  const quick = async (a) => {
    setErr(null); setBusy(a.email)
    try { done(await login(a.email, a.password)) } catch (e2) { setErr(e2) } finally { setBusy(null) }
  }

  const groups = ['customer', 'teammate', 'admin'].map((r) => [r, (demo.data || []).filter((a) => a.role === r)])

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] items-start">
      <Card className="p-6 sm:p-8">
        <div className="kicker">{mode === 'login' ? 'Welcome back' : 'Create account'}</div>
        <h1 className="display mt-2 text-4xl">{mode === 'login' ? `Sign in to ${APP_NAME}` : 'Start planning your week'}</h1>
        <p className="mt-1 font-serif italic text-muted">by Sobeys · use your demo account or create one</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <label className="block"><span className="text-sm font-semibold">First name</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
            </label>
          )}
          <label className="block"><span className="text-sm font-semibold">Email</span>
            <input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
          </label>
          <label className="block"><span className="text-sm font-semibold">Password</span>
            <input required type="password" minLength={mode === 'register' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line bg-surface-2 px-4" />
          </label>
          <ErrorBox error={err} />
          <Button type="submit" size="lg" className="w-full" busy={busy === 'form'}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
        </form>
        <button className="mt-4 text-sm text-primary font-semibold" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create a shopper account' : 'Already have an account? Sign in'}
        </button>
      </Card>

      <div>
        <div className="kicker">Demo mode</div>
        <h2 className="display mt-2 text-3xl">One tap into any persona</h2>
        <p className="text-muted mt-1">Each account is seeded with synthetic data so the pitch flows without typing.</p>
        <div className="mt-5 space-y-5">
          {groups.map(([role, list]) => list.length > 0 && (
            <div key={role}>
              <div className="flex items-center gap-2 font-bold text-sm text-muted mb-2">
                {(() => { const I = ROLE_ICON[role]; return <I className="size-4" /> })()} {ROLE_TITLE[role]}
              </div>
              <div className="stagger grid gap-2 sm:grid-cols-2">
                {list.map((a) => (
                  <button key={a.email} onClick={() => quick(a)} disabled={!!busy}
                    className="card lift p-4 text-left hover:border-primary disabled:opacity-60">
                    <div className="font-bold">{a.label}</div>
                    <div className="text-sm text-muted mt-0.5">{a.note}</div>
                    <div className="text-xs text-muted mt-2 font-mono">{a.email} / {a.password}</div>
                    {busy === a.email && <div className="text-xs text-primary mt-1">Signing in…</div>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
