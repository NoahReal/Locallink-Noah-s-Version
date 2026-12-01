import { Check, ChevronDown, Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { t } from '../lib/i18n'

// Ingredient words a household can leave out. The planner skips any product whose name contains the word,
// so only words that match something in the catalogue are offered.
export const WORDS = [
  ['mushroom', 'Mushrooms', 'Vegetables'], ['onion', 'Onions', 'Vegetables'], ['garlic', 'Garlic', 'Vegetables'],
  ['pepper', 'Bell peppers', 'Vegetables'], ['tomato', 'Tomatoes', 'Vegetables'], ['spinach', 'Spinach', 'Vegetables'],
  ['broccoli', 'Broccoli', 'Vegetables'], ['cauliflower', 'Cauliflower', 'Vegetables'], ['zucchini', 'Zucchini', 'Vegetables'],
  ['cabbage', 'Cabbage', 'Vegetables'], ['cucumber', 'Cucumber', 'Vegetables'], ['carrot', 'Carrots', 'Vegetables'],
  ['sweet potato', 'Sweet potatoes', 'Vegetables'], ['squash', 'Squash', 'Vegetables'], ['fiddlehead', 'Fiddleheads', 'Vegetables'],
  ['green bean', 'Green beans', 'Vegetables'], ['avocado', 'Avocado', 'Fruit'], ['cilantro', 'Cilantro', 'Herbs & flavours'],
  ['ginger', 'Ginger', 'Herbs & flavours'], ['curry', 'Curry paste', 'Herbs & flavours'], ['salsa', 'Salsa', 'Herbs & flavours'],
  ['pesto', 'Pesto', 'Herbs & flavours'], ['mustard', 'Mustard', 'Herbs & flavours'], ['coconut', 'Coconut', 'Herbs & flavours'],
  ['maple', 'Maple syrup', 'Herbs & flavours'], ['honey', 'Honey', 'Herbs & flavours'], ['apple', 'Apples', 'Fruit'],
  ['banana', 'Bananas', 'Fruit'], ['blueberr', 'Blueberries', 'Fruit'], ['strawberr', 'Strawberries', 'Fruit'], ['lemon', 'Lemons', 'Fruit'],
  ['beef', 'Beef', 'Meat & fish'], ['pork', 'Pork', 'Meat & fish'], ['bacon', 'Bacon', 'Meat & fish'], ['ham', 'Ham', 'Meat & fish'],
  ['sausage', 'Sausage', 'Meat & fish'], ['chicken', 'Chicken', 'Meat & fish'], ['turkey', 'Turkey', 'Meat & fish'],
  ['salmon', 'Salmon', 'Meat & fish'], ['haddock', 'Haddock', 'Meat & fish'], ['shrimp', 'Shrimp', 'Meat & fish'],
  ['mussel', 'Mussels', 'Meat & fish'], ['scallop', 'Scallops', 'Meat & fish'], ['tofu', 'Tofu', 'Beans & more'],
  ['chickpea', 'Chickpeas', 'Beans & more'], ['black bean', 'Black beans', 'Beans & more'], ['lentil', 'Lentils', 'Beans & more'],
  ['quinoa', 'Quinoa', 'Beans & more'], ['egg', 'Eggs', 'Dairy & eggs'], ['cheddar', 'Cheddar', 'Dairy & eggs'],
  ['mozzarella', 'Mozzarella', 'Dairy & eggs'], ['parmesan', 'Parmesan', 'Dairy & eggs'], ['feta', 'Feta', 'Dairy & eggs'],
  ['sour cream', 'Sour cream', 'Dairy & eggs'], ['yogurt', 'Yogurt', 'Dairy & eggs'], ['cream', 'Cream', 'Dairy & eggs'],
]

const split = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean)

/** "Anything to leave out?" as a searchable dropdown of ingredients, with the picks shown as chips. */
export default function LeaveOutPicker({ value, onChange, catalog = [] }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const listId = useId()
  const wrap = useRef(null)
  const searchRef = useRef(null)
  const chosen = split(value).map((x) => x.toLowerCase())

  const names = useMemo(() => catalog.filter((c) => c.product).map((c) => `${c.name} ${c.key.replace(/_/g, ' ')}`.toLowerCase()), [catalog])
  const options = useMemo(() => WORDS.filter(([w]) => !names.length || names.some((n) => n.includes(w))), [names])
  const shown = options.filter(([w, label]) => !q || t(label).toLowerCase().includes(q.toLowerCase()) || w.includes(q.toLowerCase()))
  const groups = [...new Set(shown.map((o) => o[2]))]
  const labelOf = (w) => options.find((o) => o[0] === w)?.[1] || w

  const toggle = (w) => {
    const next = chosen.includes(w) ? chosen.filter((x) => x !== w) : [...chosen, w]
    onChange(next.join(', '))
  }

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    setTimeout(() => searchRef.current?.focus(), 0)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div className="max-w-xl" ref={wrap}>
      <div className="font-semibold">{t('Anything to leave out?')}</div>
      <div className="text-sm text-muted">{t('Pick ingredients and we keep them out of every meal.')}</div>
      <div className="relative mt-2">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox"
          className={`flex h-12 w-full items-center justify-between rounded-lg border bg-surface px-4 text-left transition ${open ? 'border-primary' : 'border-line-strong hover:border-ink'}`}>
          <span className={chosen.length ? 'font-medium' : 'text-muted'}>
            {chosen.length ? t('{n} left out', { n: chosen.length }) : t('Choose ingredients to leave out')}
          </span>
          <ChevronDown className={`size-4 text-muted transition ${open ? 'rotate-180' : ''}`} />
        </button>
        <AnimatePresence>
          {open && (
            <motion.div id={listId} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.16 }} className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
              <label className="flex items-center gap-2 border-b border-line px-3 py-2.5">
                <Search className="size-4 text-muted" aria-hidden />
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search ingredients')} aria-label={t('Search ingredients')}
                  className="min-w-0 flex-1 bg-transparent outline-none" />
              </label>
              <div role="listbox" aria-multiselectable="true" aria-label={t('Ingredients to leave out')} className="max-h-72 overflow-y-auto p-1.5">
                {groups.map((g) => (
                  <div key={g}>
                    <div className="px-2.5 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">{t(g)}</div>
                    {shown.filter((o) => o[2] === g).map(([w, label]) => {
                      const on = chosen.includes(w)
                      return (
                        <button type="button" key={w} role="option" aria-selected={on} onClick={() => toggle(w)}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition ${on ? 'bg-danger-soft text-danger' : 'hover:bg-surface-2'}`}>
                          <span className={`grid size-4.5 shrink-0 place-items-center rounded border ${on ? 'border-danger bg-danger text-white' : 'border-line-strong'}`}>{on && <Check className="size-3" />}</span>
                          {t(label)}
                        </button>
                      )
                    })}
                  </div>
                ))}
                {!shown.length && <p className="px-3 py-4 text-sm text-muted">{t('No ingredient matches that search.')}</p>}
              </div>
              <div className="flex justify-end border-t border-line p-2">
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-semibold text-surface">{t('Done')}</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {chosen.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-live="polite">
          {chosen.map((w) => (
            <span key={w} className="anim-pop inline-flex items-center gap-1.5 rounded-full border border-danger/40 bg-danger-soft py-1 pl-3 pr-1.5 text-sm font-medium text-danger">
              {t(labelOf(w))}
              <button type="button" onClick={() => toggle(w)} aria-label={t('Remove {name}', { name: t(labelOf(w)) })} className="grid size-5 place-items-center rounded-full hover:bg-danger/15"><X className="size-3.5" /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
