import { getLang } from './i18n'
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
    clearLoadCache()
    setMe(m)
    setLargeText(!!m.large_text)
    return m
  }
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); clearLoadCache(); setMe(null); setTourStep(null) }
  /** One click, no typing: a temporary shopper with a week already planned. */
  const guest = async () => {
    const m = await api('/auth/guest', { method: 'POST' })
    clearLoadCache()
    setMe(m)
    setLargeText(false)
    return m
  }

  /** Demo sign-in: only the first name goes to the server; the email and password stay in the browser. */
  const demoSignIn = async (name) => {
    const m = await api('/auth/demo-signin', { method: 'POST', body: { name } })
    clearLoadCache()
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
    <Ctx.Provider value={{ me, meta, refresh, login, logout, guest, demoSignIn, tourStep, setTourStep, theme, setTheme, largeText, setLargeText }}>
      {children}
    </Ctx.Provider>
  )
}

export const useApp = () => useContext(Ctx)

// Small per-session cache so going Back shows the page instantly (and page transitions can match it).
const LOAD_CACHE = new Map()
export const clearLoadCache = () => LOAD_CACHE.clear()

export function useLoad(fn, deps = [], key = null) {
  const cacheKey = key && `${getLang()}:${key}` // French and English data are cached apart
  const [state, setState] = useState(() => (cacheKey && LOAD_CACHE.has(cacheKey)
    ? { data: LOAD_CACHE.get(cacheKey), error: null, loading: false } : { data: null, error: null, loading: true }))
  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: !s.data, error: null }))
    try { const data = await fn(); if (cacheKey) LOAD_CACHE.set(cacheKey, data); setState({ data, error: null, loading: false }) }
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
