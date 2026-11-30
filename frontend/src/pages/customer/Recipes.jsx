import { Clock, Search, ShieldAlert, Tag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import Hub from '../../components/Hub'
import { Chip, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { CUISINE_LABELS, label, money } from '../../lib/format'
import { t } from '../../lib/i18n'
import { lastDish } from '../../lib/motion'

const VIEW = { show: 'fits', meal: 'dinner' } // remembered while the app is open, so Back returns to the same tab

export default function Recipes() {
  const { data, loading, error, reload } = useLoad(() => api('/recipes'), [], 'recipes')
  const [show, setShowState] = useState(VIEW.show)
  const [meal, setMealState] = useState(VIEW.meal)
  const setShow = (v) => { VIEW.show = v; setShowState(v) }
  const setMeal = (v) => { VIEW.meal = v; setMealState(v) }
  const [cuisine, setCuisine] = useState(null)
  const [q, setQ] = useState('')

  const rows = useMemo(() => (data?.recipes || []).filter((r) =>
    r.meal === meal && (show === 'all' || r.fits) && (!cuisine || r.cuisine === cuisine)
    && (!q || `${r.title} ${r.ingredients.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [data, show, cuisine, q, meal])
  const cuisines = [...new Set((data?.recipes || []).filter((r) => r.meal === meal).map((r) => r.cuisine))].sort()

  if (loading) return <Spinner label={t("Opening the recipe box…")} />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const fitCount = data.recipes.filter((r) => r.fits).length

  return (
    <div>
      <Hub />
      <PageHeader eyebrow={t('Priced at {store}', { store: data.store.name.replace(' (Demo)', '') })} title={t("Recipes")}
        actions={<label className="flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3"><Search className="size-4 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search dishes or ingredients")} aria-label={t("Search recipes")} className="w-52 bg-transparent outline-none" /></label>}>
        {t('{n} of {m} recipes fit your household right now. Anything with an allergen, a diet clash or too long a cook time is marked, never hidden silently.', { n: fitCount, m: data.recipes.length })}
      </PageHeader>

      <div role="tablist" aria-label={t('Meal type')} className="mb-4 flex flex-wrap gap-2">
        {[['dinner', 'Dinners'], ['breakfast', 'Breakfasts'], ['lunch', 'Lunches'], ['snack', 'Snacks']].map(([id, l]) => (
          <button key={id} role="tab" aria-selected={meal === id} onClick={() => { setMeal(id); setCuisine(null) }}
            className={`rounded-full px-4 py-2 font-semibold transition ${meal === id ? 'bg-primary text-surface' : 'bg-surface-2 text-muted hover:text-ink'}`}>{t(l)}</button>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex rounded-lg bg-surface-2 p-1">
          {[['fits', 'Fits my household'], ['all', 'All recipes']].map(([id, l]) => (
            <button key={id} role="tab" aria-selected={show === id} onClick={() => setShow(id)}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold ${show === id ? 'bg-surface shadow-sm text-ink' : 'text-muted'}`}>{t(l)}</button>
          ))}
        </div>
        {cuisines.map((c) => (
          <button key={c} onClick={() => setCuisine(cuisine === c ? null : c)} aria-pressed={cuisine === c}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${cuisine === c ? 'border-primary bg-primary-soft text-primary' : 'border-line-strong hover:border-ink'}`}>
            {CUISINE_LABELS[c] || label(c)}
          </button>
        ))}
      </div>

      <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((r) => (
          <Link key={r.id} to={`/recipe/${r.id}`} data-vt-key={r.key} className={`lift group overflow-hidden rounded-xl border-2 border-ink/80 bg-surface ${r.fits ? '' : 'opacity-70'}`}>
            <FoodImg k={r.key} alt={r.title} vtName={r.key === lastDish() ? `dish-${r.key}` : undefined} className="aspect-[4/3] border-b-2 border-ink/80" rounded="" />
            <div className="bg-[#e3f6d8] p-4 dark:bg-primary-soft">
              <div className="font-serif text-xl font-semibold leading-snug text-ink">{r.title}</div>
              <p className="mt-1 line-clamp-2 text-sm text-ink/75"><span className="font-semibold">{t("Ingredients:")}</span> {r.ingredients.join(', ')}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip className="bg-surface/80 text-ink"><Clock className="size-3" />{r.cook_min} min</Chip>
                {r.cost != null && <Chip className="bg-surface/80 text-ink">{money(r.cost)}</Chip>}
                {r.deals > 0 && <Chip className="bg-primary text-surface"><Tag className="size-3" />{r.deals} on deal</Chip>}
                {!r.fits && <Chip className="bg-danger-soft text-danger"><ShieldAlert className="size-3" />{r.why_not}</Chip>}
              </div>
            </div>
          </Link>
        ))}
      </div>
      {rows.length === 0 && <p className="py-10 text-center text-muted">{t("No recipes match. Try \"All recipes\" or another cuisine.")}</p>}
    </div>
  )
}
