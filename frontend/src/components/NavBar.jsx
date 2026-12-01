import { ChevronDown, LogOut, Menu, Moon, Search, Sun, Type, X, ListChecks } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { APP_BYLINE, APP_NAME } from '../config'
import { api } from '../lib/api'
import { homeFor, useApp } from '../lib/app'
import SearchBox from './SearchBox'
import { Modal } from './ui'
import { t, useLang } from '../lib/i18n'

const LINKS = {
  customer: [['/plan', 'This week'], ['/recipes', 'Recipes'], ['/list', 'Shopping list'], ['/budget', 'Budget'], ['/deals', 'Deals'], ['/tonight', 'Tonight'], ['/stores', 'Stores']],
  teammate: [['/team', 'Restock'], ['/team/demand', 'Planned demand'], ['/team/markdowns', 'Markdowns'], ['/deals', 'Store deals']],
  admin: [['/admin', 'Overview'], ['/admin/deals', 'Deals'], ['/admin/verification', 'Verification'], ['/admin/products', 'Products'], ['/admin/recipes', 'Recipes'], ['/team', 'Store view']],
  guest: [['/how', 'How it works'], ['/stores', 'Stores']],
}

export function Logo({ className = '' }) {
  return (
    <span className={`flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${className}`}>
      <img src="/favicon.svg" alt="" className="size-7 rounded-md" />
      <span className="font-serif text-lg sm:text-[1.35rem] font-semibold tracking-tight">{APP_NAME}</span>
      <span className="font-serif text-sm sm:text-[0.95rem] italic text-muted">{APP_BYLINE}</span>
      <span className="ml-1 hidden rounded-md border border-line-strong px-1.5 py-px text-[0.65rem] font-semibold uppercase tracking-wider text-muted sm:inline xl:hidden 2xl:inline">{t("Prototype")}</span>
    </span>
  )
}

function IconBtn({ label, onClick, children, pressed, className = 'grid' }) {
  return (
    <button
      onClick={onClick} aria-label={label} title={label} aria-pressed={pressed}
      className={`${className} size-9 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink ${pressed ? 'bg-primary-soft text-primary' : ''}`}
    >
      {children}
    </button>
  )
}

export default function NavBar() {
  const { me, logout, login, theme, setTheme, largeText, setLargeText } = useApp()
  const { lang, setLang } = useLang()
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
    `link-underline whitespace-nowrap py-1 text-[0.95rem] font-medium transition ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`

  return (
    <nav style={{ viewTransitionName: "site-nav" }} className="sticky top-0 z-[1000] border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 sm:gap-4 px-3 sm:px-4">
        <Link to={homeFor(me)} aria-label={`${APP_NAME} home`}><Logo /></Link>
        {role !== 'customer' && role !== 'guest' && (
          <span className="hidden sm:inline font-serif italic text-sm text-accent">
            {role === 'admin' ? t('Head office') : me.store?.name?.replace(' (Demo)', '')}
          </span>
        )}
        <div className="hidden xl:flex items-center gap-3 ml-3 2xl:gap-5 2xl:ml-6">
          {LINKS[role].map(([to, l]) => <NavLink key={to} to={to} end className={linkCls}>{t(l)}</NavLink>)}
        </div>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <IconBtn className="hidden sm:grid" label={t("Search stores, recipes and products")} onClick={() => setSearch(true)}><Search className="size-[18px]" /></IconBtn>
          <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} aria-label={lang === 'fr' ? 'Switch to English' : 'Passer au français'}
            title={lang === 'fr' ? 'English' : 'Français'} className="h-9 rounded-lg px-1.5 sm:px-2 text-sm font-bold tracking-wide text-muted transition hover:bg-surface-2 hover:text-ink">
            <span className={lang === 'en' ? 'text-ink' : ''}>EN</span><span className="mx-0.5 opacity-40">/</span><span className={lang === 'fr' ? 'text-ink' : ''}>FR</span>
          </button>
          <IconBtn className="hidden sm:grid" label={t("Larger text")} pressed={largeText} onClick={() => setLargeText(!largeText)}><Type className="size-[18px]" /></IconBtn>
          <IconBtn className="hidden sm:grid" label={theme === 'dark' ? t('Switch to light mode') : t('Switch to dark mode')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </IconBtn>
          {role === 'customer' && (
            <Link to="/setup" className="ml-2 hidden md:inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-strong"><ListChecks className="mr-1.5 size-4" />{t("My 10 questions")}</Link>
          )}
          {me ? (
            <div className="relative sm:ml-1" ref={ref}>
              <button
                onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu"
                className="flex items-center gap-1 rounded-lg py-1 pl-1 pr-1.5 hover:bg-surface-2"
              >
                <span className="grid size-8 place-items-center rounded-md bg-primary font-serif font-semibold text-surface">{me.name[0]}</span>
                <ChevronDown className="hidden sm:block size-4 text-muted" />
              </button>
              {menu && (
                <div role="menu" className="card anim-pop absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] p-2">
                  <div className="px-3 py-2">
                    <div className="font-serif text-lg font-semibold">{me.name}</div>
                    <div className="text-sm text-muted">{me.guest ? t('Demo account, nothing saved') : `${me.email} · ${me.role}`}</div>
                  </div>
                  <div className="rule my-1" />
                  {me.role === 'customer' && (
                    <Link role="menuitem" to="/setup" onClick={() => setMenu(false)} className="block rounded-md px-3 py-2 hover:bg-surface-2">{t("Edit my household answers")}</Link>
                  )}
                  <Link role="menuitem" to="/credits" onClick={() => setMenu(false)} className="block rounded-md px-3 py-2 hover:bg-surface-2">{t("Credits")}</Link>
                  <div className="px-3 pt-3 pb-1 font-serif italic text-sm text-accent">{t("Switch demo account")}</div>
                  {demo.filter((a) => a.email !== me.email).map((a) => (
                    <button key={a.email} role="menuitem" onClick={() => switchTo(a)} className="block w-full text-left rounded-md px-3 py-2 hover:bg-surface-2">
                      <div className="font-semibold text-sm">{a.label}</div>
                      <div className="text-xs text-muted">{a.note}</div>
                    </button>
                  ))}
                  <div className="rule my-1" />
                  <button role="menuitem" onClick={async () => { await logout(); nav('/') }} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-danger hover:bg-surface-2">
                    <LogOut className="size-4" /> {t("Sign out")}</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/start" className="ml-2 hidden sm:inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-strong"><ListChecks className="mr-1.5 size-4" />{t('10 questions')}</Link>
              <Link to="/login" className="ml-1 h-9 inline-flex items-center rounded-lg border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2">{t("Sign in")}</Link>
            </>
          )}
          <button className="xl:hidden ml-1 grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label={t("Menu")} aria-expanded={mobile} onClick={() => setMobile(!mobile)}>
            {mobile ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {mobile && (
        <div className="anim-fade xl:hidden border-t border-line px-4 py-3 flex flex-col gap-2">
          {role === 'customer' && <Link to="/setup" onClick={() => setMobile(false)} className="mb-1 inline-flex items-center gap-2 self-start rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white"><ListChecks className="size-4" />{t('My 10 questions')}</Link>}
          {LINKS[role].map(([to, l]) => <NavLink key={to} to={to} end className={linkCls} onClick={() => setMobile(false)}>{t(l)}</NavLink>)}
          <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-3 sm:hidden">
            <button onClick={() => { setMobile(false); setSearch(true) }} className="flex basis-full items-center justify-center gap-2 rounded-lg border border-line py-2 text-sm font-semibold"><Search className="size-4" />{t("Search")}</button>
            <button onClick={() => setLargeText(!largeText)} aria-pressed={largeText} className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line py-2 text-sm font-semibold"><Type className="size-4" />{t("Larger text")}</button>
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line py-2 text-sm font-semibold">{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}{theme === 'dark' ? t('Light mode') : t('Dark mode')}</button>
          </div>
        </div>
      )}
      <Modal open={search} onClose={() => setSearch(false)} title={t("Search")}>
        <SearchBox autoFocus onPick={() => setSearch(false)} />
      </Modal>
    </nav>
  )
}
