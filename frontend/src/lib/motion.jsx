import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { money } from './format'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const supported = () => typeof document !== 'undefined' && 'startViewTransition' in document && !reduce()
// Wait for React to commit the new page. (Frame callbacks are paused while a view transition holds its
// snapshot, so use timers rather than requestAnimationFrame.)
const frames = (n = 2) => new Promise((r) => setTimeout(r, 16 * n + 8))

// Rough "depth" of each section, so moving deeper slides left and going back slides right.
const ORDER = ['/', '/how', '/start', '/login', '/setup', '/plan', '/recipes', '/recipe', '/list', '/voila', '/budget', '/deals', '/tonight', '/stores', '/credits',
  '/team', '/team/demand', '/team/markdowns', '/admin', '/admin/deals', '/admin/verification', '/admin/products', '/admin/recipes']
const depth = (path) => {
  const p = path.split('?')[0]
  const i = ORDER.findIndex((o) => o === p || (o !== '/' && p.startsWith(o + '/')))
  return i < 0 ? ORDER.length : i
}

// Back/Forward buttons. Registered once, at load, in the capture phase, so it runs before React Router
// re-renders: the old page is still on screen when the browser takes its "before" snapshot.
// The dish whose picture is travelling between a list and its recipe page. Only that one card gets a
// view-transition-name, so the browser snapshots one picture instead of every card on the page.
let LAST_DISH = null
export const lastDish = () => LAST_DISH

// Scroll positions per page, so Back returns to where you were (and forward starts at the top).
const SCROLL = new Map()
const here = () => window.location.pathname + window.location.search
if (typeof window !== 'undefined') {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  window.addEventListener('popstate', () => {
    const restore = async () => { await frames(3); window.scrollTo(0, SCROLL.get(here()) || 0) }
    if (!supported()) { restore(); return }
    document.documentElement.dataset.navDir = 'back'
    document.startViewTransition(restore)
  }, { capture: true })
}

/**
 * Page transitions with the browser's View Transitions API: internal link clicks and the Back button
 * slide the page (direction-aware) and morph shared elements, like a recipe card's picture into the
 * recipe page header. Browsers without the API, and people who prefer reduced motion, get instant pages.
 */
export function useViewTransitions() {
  const nav = useNavigate()
  useEffect(() => {
    if (!('startViewTransition' in document)) return
    document.documentElement.classList.add('vt')
    const onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !supported()) return
      const a = e.target.closest?.('a[href]')
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.noTransition != null) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname.startsWith('/api') || url.pathname.startsWith('/docs')) return
      const to = url.pathname + url.search + url.hash
      if (to === window.location.pathname + window.location.search + window.location.hash) return
      e.preventDefault()
      document.documentElement.dataset.navDir = a.dataset.dir || (depth(url.pathname) >= depth(window.location.pathname) ? 'fwd' : 'back')
      const state = a.dataset.vtKey ? { vtKey: a.dataset.vtKey } : undefined
      if (a.dataset.vtKey) {
        LAST_DISH = a.dataset.vtKey
        // the picture inside the link, or else the biggest picture of that dish on the page
        const pic = a.querySelector('[data-dish]') || [...document.querySelectorAll(`[data-dish="${CSS.escape(LAST_DISH)}"]`)]
          .sort((x, y) => y.offsetWidth - x.offsetWidth)[0]
        document.querySelectorAll('[data-dish]').forEach((el) => { if (el !== pic) el.style.viewTransitionName = '' })
        if (pic) pic.style.viewTransitionName = `dish-${LAST_DISH}`
      }
      SCROLL.set(here(), window.scrollY)
      document.startViewTransition(async () => { nav(to, { state }); window.scrollTo(0, 0); await frames(3) })
    }
    document.addEventListener('click', onClick, true) // capture: before React Router's own Link handler
    return () => document.removeEventListener('click', onClick, true)
  }, [nav])
}

/** Navigate in code with the same transition (e.g. after a button press). */
export function transitionTo(nav, to, dir = 'fwd') {
  if (!supported()) return nav(to)
  document.documentElement.dataset.navDir = dir
  SCROLL.set(here(), window.scrollY)
  document.startViewTransition(async () => { nav(to); window.scrollTo(0, 0); await frames(3) })
}

// ------------------------------------------------------------------ toasts
/** Show a short confirmation, e.g. toast('Swapped'). */
export function toast(message, tone = 'ok') {
  window.dispatchEvent(new CustomEvent('ft-toast', { detail: { message, tone, id: Math.random().toString(36).slice(2) } }))
}

export function Toaster() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const on = (e) => {
      const it = e.detail
      setItems((xs) => [...xs.slice(-2), it])
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== it.id)), 2600)
    }
    window.addEventListener('ft-toast', on)
    return () => window.removeEventListener('ft-toast', on)
  }, [])
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-[2500] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div key={it.id} layout
            initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-lg ${it.tone === 'warn' ? 'bg-gold-soft text-gold' : 'bg-ink text-bg'}`}>
            <motion.svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <motion.path d="M5 12.5l4.5 4.5L19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.1 }} />
            </motion.svg>
            {it.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Animated number that rolls to its new value. */
export function useRolling(value, duration = 600, initial = value) {
  const [shown, setShown] = useState(initial)
  useEffect(() => {
    if (reduce() || typeof value !== 'number') { setShown(value); return }
    let raf, start
    const from = shown
    const step = (ts) => {
      start ??= ts
      const p = Math.min(1, (ts - start) / duration)
      setShown(from + (value - from) * (1 - (1 - p) ** 3))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return shown
}

/** Money that ticks to its value (counting up from zero the first time it appears). */
export function TickMoney({ value, fromZero = false, className = '' }) {
  const [start] = useState(() => (fromZero ? 0 : value))
  const shown = useRolling(value, 700, start)
  return <span className={`num ${className}`}>{money(Math.round(shown * 100) / 100)}</span>
}

/** A bar that grows to its width when it scrolls into view. */
export function GrowBar({ pct, className = 'bg-primary', delay = 0 }) {
  return (
    <motion.div className={`h-full rounded-full ${className}`} initial={{ width: 0 }} whileInView={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      viewport={{ once: true }} transition={{ type: 'spring', stiffness: 90, damping: 20, delay }} />
  )
}
