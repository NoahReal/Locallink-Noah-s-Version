import { Check, ChevronDown, Plus, Search, X } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import { t } from '../lib/i18n'

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * Search-and-add for "already at home": instant suggestions as you type, plus a browsable list grouped by aisle.
 * catalog: [{ key, name, group, product }], selected: keys, onToggle(key)
 */
export default function PantryPicker({ catalog, selected, onToggle, hide = [] }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [browse, setBrowse] = useState(false)
  const [openGroup, setOpenGroup] = useState(null)
  const listId = useId()
  const inputRef = useRef(null)
  const sel = useMemo(() => new Set(selected), [selected])
  const byKey = useMemo(() => Object.fromEntries(catalog.map((c) => [c.key, c])), [catalog])

  const results = useMemo(() => {
    const n = norm(q.trim())
    if (!n) return []
    return catalog
      .map((c) => {
        const name = norm(c.name)
        const score = name.startsWith(n) ? 0 : name.split(/[\s,(]+/).some((w) => w.startsWith(n)) ? 1 : name.includes(n) ? 2 : norm(c.group).includes(n) ? 3 : 9
        return [score, c]
      })
      .filter(([s]) => s < 9)
      .sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name))
      .slice(0, 8)
      .map(([, c]) => c)
  }, [q, catalog])

  const groups = useMemo(() => {
    const g = {}
    for (const c of catalog) (g[c.group] ||= []).push(c)
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b))
  }, [catalog])

  const pick = (c) => {
    onToggle(c.key)
    setQ('')
    setActive(0)
    inputRef.current?.focus()
  }
  const onKey = (e) => {
    if (!results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % results.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length) }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[active]) }
    else if (e.key === 'Escape') { setOpen(false) }
  }

  const extras = selected.filter((k) => !hide.includes(k) && byKey[k])

  return (
    <div className="mt-6">
      <div className="font-serif text-lg font-semibold">{t('Anything else at home?')}</div>
      <div className="mb-3 text-sm text-muted">{t('Search {n} groceries and household basics. Store items come off your list; the rest is saved with your pantry.', { n: catalog.length })}</div>

      <div className="relative">
        <label className="flex h-12 items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-4 transition focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-soft)]">
          <Search className="size-4 text-muted" aria-hidden />
          <input
            ref={inputRef} value={q} role="combobox" aria-expanded={open && results.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
            onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0) }} onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)} onKeyDown={onKey}
            placeholder={t('Try "cumin", "frozen peas" or "ketchup"')} aria-label={t('Search pantry items')}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
          {q && <button type="button" onClick={() => setQ('')} aria-label={t('Clear')} className="text-muted hover:text-ink"><X className="size-4" /></button>}
        </label>
        {open && q.trim() && (
          <ul id={listId} role="listbox" className="anim-pop absolute inset-x-0 top-full z-30 mt-1.5 max-h-80 overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl">
            {results.map((c, i) => {
              const on = sel.has(c.key)
              return (
                <li key={c.key} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(c) }} onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 ${i === active ? 'bg-surface-2' : ''}`}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block text-xs text-muted">{t(c.group)}{c.product ? ` · ${t('sold at your store')}` : ''}</span>
                  </span>
                  {on ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Check className="size-4" />{t('Added')}</span>
                    : <Plus className="size-4 shrink-0 text-muted" aria-hidden />}
                </li>
              )
            })}
            {!results.length && <li className="px-3 py-3 text-sm text-muted">{t('Nothing matches "{q}". Try a simpler word.', { q })}</li>}
          </ul>
        )}
      </div>

      {extras.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-live="polite">
          {extras.map((k) => (
            <span key={k} className="anim-pop inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary-soft py-1 pl-3 pr-1.5 text-sm font-medium text-primary">
              {byKey[k].name}
              <button type="button" onClick={() => onToggle(k)} aria-label={t('Remove {name}', { name: byKey[k].name })} className="grid size-5 place-items-center rounded-full hover:bg-primary/15"><X className="size-3.5" /></button>
            </span>
          ))}
        </div>
      )}

      <button type="button" onClick={() => setBrowse(!browse)} aria-expanded={browse}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <ChevronDown className={`size-4 transition ${browse ? 'rotate-180' : ''}`} />{browse ? t('Hide the full list') : t('Browse everything by aisle')}
      </button>
      {browse && (
        <div className="anim-fade mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {groups.map(([g, items]) => {
            const count = items.filter((c) => sel.has(c.key)).length
            const isOpen = openGroup === g
            return (
              <div key={g}>
                <button type="button" onClick={() => setOpenGroup(isOpen ? null : g)} aria-expanded={isOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-surface-2">
                  <span className="font-semibold">{t(g)} <span className="ml-1 text-sm font-normal text-muted">{items.length}</span></span>
                  <span className="flex items-center gap-3">
                    {count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-surface">{t('{n} at home', { n: count })}</span>}
                    <ChevronDown className={`size-4 text-muted transition ${isOpen ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {isOpen && (
                  <div className="anim-fade flex flex-wrap gap-2 px-4 pb-4">
                    {items.map((c) => {
                      const on = sel.has(c.key)
                      return (
                        <button key={c.key} type="button" onClick={() => onToggle(c.key)} aria-pressed={on}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition ${on ? 'border-primary bg-primary-soft text-primary' : 'border-line-strong hover:border-ink'}`}>
                          {on && <Check className="size-3.5" />}{c.name}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
