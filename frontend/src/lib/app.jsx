import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

const Ctx = createContext(null)

// Per-viewer conveniences only (theme, text size). Wrapped: storage can be unavailable.
function readPref(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
function writePref(key, value) {
  try { localStorage.setItem(key, value) } catch { /* private mode */ }
}

export function AppProvider({ children }) {
  const [me, setMe] = useState(undefined) // undefined = loading, null = signed out
  const [meta, setMeta] = useState(null)
  const [theme, setTheme] = useState(() => readPref('ft-theme', 'light'))
  const [largeText, setLargeText] = useState(() => readPref('ft-large', '0') === '1')

  useEffect(() => { document.documentElement.dataset.theme = theme; writePref('ft-theme', theme) }, [theme])
  useEffect(() => {
    if (largeText) document.documentElement.dataset.largeText = ''
    else delete document.documentElement.dataset.largeText
    writePref('ft-large', largeText ? '1' : '0')
  }, [largeText])

  const refresh = useCallback(async () => {
    try {
      const m = await api('/auth/me')
      setMe(m)
      if (m?.large_text) setLargeText(true)
    } catch { setMe(null) }
  }, [])

  useEffect(() => { refresh(); api('/meta').then(setMeta).catch(() => {}) }, [refresh])
  // If the server no longer accepts the session, go to sign-in with a friendly note instead of a dead end.
  useEffect(() => {
    const onExpired = () => {
      setMe((cur) => {
        if (cur && !window.location.pathname.startsWith('/login')) {
          const next = encodeURIComponent(window.location.pathname)
          window.location.assign(`/login?expired=1&next=${next}`)
        }
        return null
      })
    }
    window.addEventListener('session-expired', onExpired)
    return () => window.removeEventListener('session-expired', onExpired)
  }, [])

  const login = async (email, password) => {
    const m = await api('/auth/login', { method: 'POST', body: { email, password } })
    setMe(m)
    setLargeText(!!m.large_text)
    return m
  }
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); setMe(null); setTourStep(null) }
  /** One click, no typing: a temporary shopper with a week already planned. */
  const guest = async () => {
    const m = await api('/auth/guest', { method: 'POST' })
    setMe(m)
    setLargeText(false)
    return m
  }

  // Presenter tour: which stop we're on (null = off). Kept per viewer so a refresh doesn't lose the place.
  const [tourStep, setTourStepState] = useState(() => {
    const v = readPref('ft-tour', '')
    return v === '' ? null : Number(v)
  })
  const setTourStep = (v) => { setTourStepState(v); writePref('ft-tour', v == null ? '' : String(v)) }

  return (
    <Ctx.Provider value={{ me, meta, refresh, login, logout, guest, tourStep, setTourStep, theme, setTheme, largeText, setLargeText }}>
      {children}
    </Ctx.Provider>
  )
}

export const useApp = () => useContext(Ctx)

export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }))
    try { setState({ data: await fn(), error: null, loading: false }) }
    catch (e) { setState({ data: null, error: e, loading: false }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return {
    ...state, reload: run,
    setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })),
  }
}

export const homeFor = (me) =>
  !me ? '/' : me.role === 'admin' ? '/admin' : me.role === 'teammate' ? '/team' : me.onboarded ? '/plan' : '/setup'
