import { ArrowLeft, Clock, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import { Card, Chip, ErrorBox, OriginChip, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { ALLERGEN_LABELS, CUISINE_LABELS, label, money } from '../../lib/format'
import { t } from '../../lib/i18n'

export default function RecipePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const { data, loading, error } = useLoad(() => api(`/recipes/${id}`), [id], `recipe-${id}`)
  const vtKey = data?.recipe?.key || loc.state?.vtKey
  // While the details load, draw the header picture right away so the card's picture can grow into it.
  if (loading) {
    return vtKey ? (
      <div className="max-w-4xl mx-auto">
        <div className="mb-4 h-6" />
        <div className="card overflow-hidden">
          <FoodImg k={vtKey} vtName={`dish-${vtKey}`} className="h-64 sm:h-80" rounded="" />
          <div className="space-y-3 p-6"><div className="skel h-5 w-48" /><div className="skel h-9 w-2/3" /><div className="skel h-24 w-full" /></div>
        </div>
      </div>
    ) : <Spinner />
  }
  if (error) return <ErrorBox error={error} />
  const { recipe: r, ingredients, verdict } = data
  return (
    <div className="max-w-4xl mx-auto">
      <button onClick={() => nav(-1)} className="mb-4 flex items-center gap-1 font-semibold text-primary"><ArrowLeft className="size-4" />{t("Back")}</button>
      <Card className="overflow-hidden">
        <FoodImg k={r.key} protein={r.protein} alt={r.title} vtName={`dish-${r.key}`} className="h-64 sm:h-80" rounded="" />
        <div className="p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip>{CUISINE_LABELS[r.cuisine] || label(r.cuisine)}</Chip>
            <Chip><Clock className="size-3" />{r.cook_min} min</Chip>
            <Chip>{label(r.difficulty)}</Chip>
            {r.kid_friendly && <Chip>{t("Kid-friendly")}</Chip>}
            {r.healthy && <Chip className="bg-ok-soft text-ok">{t("Healthier pick")}</Chip>}
          </div>
          <h1 className="display mt-3 text-4xl">{r.title}</h1>
          {verdict && (
            <div className={`mt-4 flex items-start gap-2 rounded-xl p-4 ${verdict.ok ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger'}`}>
              {verdict.ok ? <ShieldCheck className="size-5 shrink-0" /> : <ShieldAlert className="size-5 shrink-0" />}
              <div className="font-semibold">
                {verdict.ok ? <>{t('Fits your household · about {x} at your store', { x: money(verdict.cost) })}{verdict.swaps.length > 0 && <div className="text-sm font-normal mt-1">{t('With safe swaps:')} {verdict.swaps.join('; ')}</div>}</>
                  : <>{t('Not for your household:')} {verdict.why}</>}
              </div>
            </div>
          )}
          <div className="mt-6 grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-serif text-xl font-semibold mb-3">{t('Ingredients (4 servings)')}</h2>
              <ul className="space-y-2">
                {ingredients.map((i) => (
                  <li key={i.id} className="flex items-center gap-3">
                    <FoodImg kind="products" k={i.key} category={i.category} group={i.swap_group || i.group} className="size-10 shrink-0" rounded="rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm">{i.name}</div>
                      <div className="text-xs text-muted">
                        {i.allergens.length ? t('Contains: {list}', { list: i.allergens.map((a) => t(ALLERGEN_LABELS[a])).join(', ') }) : t('No priority allergens')}
                        {!i.reviewed && ` · ${t('awaiting review')}`}
                      </div>
                    </div>
                    <OriginChip origin={i.origin} />
                  </li>
                ))}
                <li className="text-sm text-muted pt-1">{t("Plus salt, pepper and cooking oil.")}</li>
              </ul>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold mb-3">{t("Steps")}</h2>
              <ol className="space-y-3">
                {r.steps.map((s, i) => (
                  <li key={i} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-white text-sm font-bold">{i + 1}</span><span>{s}</span></li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
