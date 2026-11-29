import { Baby, Clock, Heart, Home, Info, Leaf, Loader2, Recycle, ShieldCheck, Star, Store, Tag, X, Zap } from 'lucide-react'
import { useEffect } from 'react'
import { DEAL, ORIGIN } from '../lib/format'

export function Button({ variant = 'primary', size = 'md', className = '', busy, children, ...props }) {
  const v = {
    primary: 'bg-primary text-white hover:bg-primary-strong',
    accent: 'bg-accent text-white hover:bg-accent-strong',
    ghost: 'bg-transparent border border-line text-ink hover:bg-surface-2',
    soft: 'bg-primary-soft text-primary hover:brightness-110',
    danger: 'bg-danger-soft text-danger hover:brightness-110',
  }[variant]
  const s = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4', lg: 'h-12 px-6 text-lg' }[size]
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${v} ${s} ${className}`}
      disabled={busy || props.disabled}
      {...props}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Chip({ children, className = 'bg-surface-2 text-muted', title }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${className}`}>
      {children}
    </span>
  )
}

const DEAL_ICON = { markdown: Zap, flyer: Tag, scene_plus: Star }

export const DealChip = ({ type }) => {
  if (!type || !DEAL[type]) return null
  const I = DEAL_ICON[type]
  return <Chip className={DEAL[type].cls}><I className="size-3" aria-hidden />{DEAL[type].short}</Chip>
}
export const OriginChip = ({ origin, hideImport = true }) =>
  !origin || (hideImport && origin !== 'local_atlantic') ? null : (
    <Chip className={ORIGIN[origin].cls}>{origin === 'local_atlantic' && <Leaf className="size-3" aria-hidden />}{ORIGIN[origin].short}</Chip>
  )

export function Card({ className = '', children, ...p }) {
  return <div className={`card ${className}`} {...p}>{children}</div>
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null
  return (
    <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-danger flex items-center justify-between gap-3">
      <span>{error.message || String(error)}</span>
      {onRetry && <Button size="sm" variant="ghost" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="text-center py-14 px-6">
      {Icon && <Icon className="mx-auto mb-3 size-10 text-muted" aria-hidden />}
      <h3 className="font-bold text-lg">{title}</h3>
      <div className="text-muted mt-1">{children}</div>
    </div>
  )
}

export function Stat({ label, value, sub, tone = '' }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-4 py-3">
      <div className="text-xs font-semibold text-muted">{label}</div>
      <div className={`text-2xl font-extrabold num mt-0.5 ${tone}`}>{value}</div>
      {sub && <div className="text-xs text-muted mt-0.5">{sub}</div>}
    </div>
  )
}

export function Toggle({ checked, onChange, label, hint, icon: Icon }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer select-none rounded-xl p-3 border border-line hover:bg-surface-2 transition">
      <span className={`mt-0.5 relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-primary' : 'bg-line'}`}>
        <input type="checkbox" className="sr-only" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition ${checked ? 'left-5.5' : 'left-0.5'}`} />
      </span>
      <span>
        <span className="font-semibold flex items-center gap-1.5">{Icon && <Icon className="size-4 text-primary" aria-hidden />}{label}</span>
        {hint && <span className="text-sm text-muted">{hint}</span>}
      </span>
    </label>
  )
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="anim-fade fixed inset-0 z-[2000] flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-6" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={`card anim-pop w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[90vh] overflow-auto rounded-b-none sm:rounded-b-[18px]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4">
          <h2 className="font-bold text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-surface-2"><X className="size-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function PageHeader({ eyebrow, title, children, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{title}</h1>
        {children && <p className="text-muted mt-1.5 max-w-2xl">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
    </div>
  )
}

const REASON = {
  markdown: [Zap, 'text-danger'], flyer: [Tag, 'text-primary'], scene_plus: [Star, 'text-gold'], points: [Star, 'text-gold'],
  pantry: [Home, 'text-muted'], reuse: [Recycle, 'text-ok'], swap: [ShieldCheck, 'text-info'], local: [Leaf, 'text-maple'],
  taste: [Heart, 'text-accent'], kids: [Baby, 'text-primary'], store: [Store, 'text-gold'], time: [Clock, 'text-muted'],
  safety: [ShieldCheck, 'text-ok'],
}

export function Reason({ r, compact }) {
  const [Icon, tone] = REASON[r.kind] || [Info, 'text-muted']
  return (
    <li className={`flex items-start gap-2 ${compact ? 'text-sm' : ''}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} aria-hidden />
      <span>{r.text}</span>
    </li>
  )
}
