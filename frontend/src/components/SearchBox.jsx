import { ChefHat, MapPin, Search, ShoppingBasket, Store, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import FoodImg from './FoodImg'
import { t } from '../lib/i18n'

const ICON = { city: MapPin, store: Store, recipe: ChefHat, product: ShoppingBasket }
const HEAD = { city: 'Cities', store: 'Stores', recipe: 'Recipes', product: 'Products' }

/** LocalLink-style search with grouped autocomplete. */
export default function SearchBox({ autoFocus, onPick, big, placeholder }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState([])
  const [open, setOpen] = useState(false)
  const nav = useNavigate()

  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return }
    const timer = setTimeout(() => api(`/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => setRes([])), 160)
    return () => clearTimeout(timer)
  }, [q])

  const go = (r) => {
    setOpen(false); onPick?.()
    if (r.type === 'city') nav(`/stores?city=${r.id}`)
    else if (r.type === 'store') nav(`/stores?store=${r.id}`)
    else if (r.type === 'recipe') nav(`/recipe/${r.id}`)
    else nav(`/deals?q=${encodeURIComponent(r.title)}`)
  }

  const groups = ['city', 'store', 'recipe', 'product'].map((kind) => [kind, res.filter((r) => r.type === kind)]).filter(([, l]) => l.length)

  return (
    <div className="relative w-full">
      <div className={`flex items-center gap-2 rounded-xl border border-line-strong bg-surface focus-within:border-primary ${big ? 'h-14 px-5 text-lg' : 'h-12 px-4'}`}>
        <Search className="size-5 text-muted shrink-0" aria-hidden />
        <input
          autoFocus={autoFocus} value={q} placeholder={placeholder || t('Search a city, store, recipe or ingredient')}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Enter' && res[0] && go(res[0])}
          aria-label={t("Search")} className="flex-1 bg-transparent outline-none placeholder:text-muted min-w-0"
        />
        {q && <button aria-label={t("Clear")} onClick={() => setQ('')} className="rounded-full p-1 hover:bg-surface-2"><X className="size-4" /></button>}
      </div>
      {open && groups.length > 0 && (
        <div className="card anim-pop absolute left-0 right-0 mt-2 z-50 max-h-[60vh] overflow-auto py-2 text-left">
          {groups.map(([kind, list]) => (
            <div key={kind}>
              <div className="px-4 pt-2 pb-1 font-serif italic text-sm text-accent">{t(HEAD[kind])}</div>
              {list.map((r) => {
                const Icon = ICON[r.type]
                return (
                  <button key={`${r.type}${r.id}`} onClick={() => go(r)} className="flex w-full items-center gap-3 px-4 py-2.5 hover:bg-surface-2 text-left">
                    {r.type === 'recipe' || r.type === 'product' ? (
                      <FoodImg kind={r.type === 'recipe' ? 'recipes' : 'products'} k={r.key} className="size-11 shrink-0" rounded="rounded-lg" />
                    ) : (
                      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><Icon className="size-5" /></span>
                    )}
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{r.title}</span>
                      <span className="block text-sm text-muted truncate">{r.subtitle}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
