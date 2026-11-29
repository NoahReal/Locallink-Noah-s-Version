import { Accessibility, ChevronDown, LogOut, Menu, Moon, Search, Sparkles, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { APP_NAME } from '../config'
import { api } from '../lib/api'
import { homeFor, useApp } from '../lib/app'
import SearchBox from './SearchBox'
import { Modal } from './ui'

const LINKS = {
  customer: [['/plan', 'My week'], ['/list', 'Shopping list'], ['/deals', 'Deals'], ['/tonight', 'Tonight'], ['/stores', 'Stores']],
  teammate: [['/team', 'Restock queue'], ['/team/demand', 'Planned demand'], ['/team/markdowns', 'Markdowns'], ['/deals', 'Store deals']],
  admin: [['/admin', 'Dashboard'], ['/admin/deals', 'Deals'], ['/admin/verification', 'Verification'], ['/admin/products', 'Products'], ['/admin/recipes', 'Recipes'], ['/team', 'Store view']],
  guest: [['/stores', 'Stores'], ['/how', 'How it works']],
}

export function Logo({ className = '' }) {
  return (
    <span className={`flex items-center gap-2.5 whitespace-nowrap font-extrabold text-lg tracking-tight ${className}`}>
      <img src="/favicon.svg" alt="" className="size-8 rounded-lg" />
      {APP_NAME}
    </span>
  )
}

function IconBtn({ label, onClick, children, pressed, className = 'grid' }) {
  return (
    <button
      onClick={onClick} aria-label={label} title={label} aria-pressed={pressed}
      className={`${className} size-10 place-items-center rounded-full border border-line transition hover:bg-surface-2 ${pressed ? 'bg-primary-soft text-primary' : ''}`}
    >
      {children}
    </button>
  )
}

export default function NavBar() {
  const { me, logout, login, theme, setTheme, largeText, setLargeText } = useApp()
  const [menu, setMenu] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [search, setSearch] = useState(false)
  const [demo, setDemo] = useState([])
  const ref = useRef(null)
  const nav = useNavigate()
  const role = me?.role || 'guest'

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setMenu(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  useEffect(() => { if (menu && !demo.length) api('/auth/demo-accounts').then(setDemo).catch(() => {}) }, [menu, demo.length])

  const switchTo = async (a) => {
    setMenu(false)
    const m = await login(a.email, a.password)
    nav(homeFor(m))
  }

  const linkCls = ({ isActive }) =>
    `px-3 py-2 rounded-full text-[15px] font-medium transition ${isActive ? 'text-ink bg-surface-2' : 'text-muted hover:text-ink'}`

  return (
    <nav className="sticky top-0 z-[1000] border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Link to={homeFor(me)} aria-label={`${APP_NAME} home`}><Logo /></Link>
        {role !== 'customer' && role !== 'guest' && (
          <span className="hidden sm:inline rounded-full bg-gold-soft text-gold text-xs font-bold px-2.5 py-1 uppercase tracking-wide">
            {role === 'admin' ? 'Head office' : `Teammate · ${me.store?.name?.replace(' (Demo)', '') || ''}`}
          </span>
        )}
        <div className="hidden lg:flex items-center gap-1 ml-4">
          {LINKS[role].map(([to, l]) => <NavLink key={to} to={to} end className={linkCls}>{l}</NavLink>)}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <IconBtn label="Search stores, recipes and products" onClick={() => setSearch(true)}><Search className="size-[18px]" /></IconBtn>
          <IconBtn className="hidden sm:grid" label="Larger text" pressed={largeText} onClick={() => setLargeText(!largeText)}><Accessibility className="size-[18px]" /></IconBtn>
          <IconBtn className="hidden sm:grid" label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </IconBtn>
          {role === 'customer' && (
            <Link to="/setup" className="hidden md:inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-white hover:bg-primary-strong">
              <Sparkles className="size-4" /> Plan my week
            </Link>
          )}
          {me ? (
            <div className="relative" ref={ref}>
              <button
                onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu"
                className="flex items-center gap-1.5 rounded-full border border-line py-1 pl-1 pr-2 hover:bg-surface-2"
              >
                <span className="grid size-8 place-items-center rounded-full bg-ink text-bg font-bold">{me.name[0]}</span>
                <ChevronDown className="size-4 text-muted" />
              </button>
              {menu && (
                <div role="menu" className="card anim-pop absolute right-0 mt-2 w-80 p-2">
                  <div className="px-3 py-2">
                    <div className="font-bold">{me.name}</div>
                    <div className="text-sm text-muted">{me.email} · {me.role}</div>
                  </div>
                  {me.role === 'customer' && (
                    <Link role="menuitem" to="/setup" onClick={() => setMenu(false)} className="block rounded-lg px-3 py-2 hover:bg-surface-2">Edit my household answers</Link>
                  )}
                  <Link role="menuitem" to="/credits" onClick={() => setMenu(false)} className="block rounded-lg px-3 py-2 hover:bg-surface-2">Image & map credits</Link>
                  <div className="eyebrow px-3 pt-3 pb-1 !text-muted">Switch demo account</div>
                  {demo.filter((a) => a.email !== me.email).map((a) => (
                    <button key={a.email} role="menuitem" onClick={() => switchTo(a)} className="block w-full text-left rounded-lg px-3 py-2 hover:bg-surface-2">
                      <div className="font-semibold text-sm">{a.label}</div>
                      <div className="text-xs text-muted">{a.note}</div>
                    </button>
                  ))}
                  <button role="menuitem" onClick={async () => { await logout(); nav('/') }} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-danger hover:bg-surface-2">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="h-10 inline-flex items-center rounded-full bg-primary px-4 font-semibold text-white hover:bg-primary-strong">Sign in</Link>
          )}
          <button className="lg:hidden grid size-10 place-items-center rounded-full border border-line" aria-label="Menu" onClick={() => setMobile(!mobile)}>
            {mobile ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {mobile && (
        <div className="anim-fade lg:hidden border-t border-line px-4 py-2 flex flex-col">
          {LINKS[role].map(([to, l]) => <NavLink key={to} to={to} end className={linkCls} onClick={() => setMobile(false)}>{l}</NavLink>)}
          <div className="mt-2 flex gap-2 border-t border-line pt-3 pb-1 sm:hidden">
            <button onClick={() => setLargeText(!largeText)} aria-pressed={largeText} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-line py-2 text-sm font-semibold"><Accessibility className="size-4" />Larger text</button>
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-line py-2 text-sm font-semibold">{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}{theme === 'dark' ? 'Light' : 'Dark'} mode</button>
          </div>
        </div>
      )}
      <Modal open={search} onClose={() => setSearch(false)} title="Search">
        <SearchBox autoFocus onPick={() => setSearch(false)} />
      </Modal>
    </nav>
  )
}
