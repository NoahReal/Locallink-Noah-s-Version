import { ArrowRight, ListChecks } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLoad } from '../lib/app'
import { api } from '../lib/api'
import { ALLERGEN_LABELS, CUISINE_LABELS, DIET_LABELS, money0 } from '../lib/format'
import { t } from '../lib/i18n'

/** "Your 10 answers" right on the plan page: every answer is one click from its question. */
export default function AnswersStrip() {
  const res = useLoad(() => api('/household'), [])
  const h = res.data
  if (!h) return null
  const people = t(h.adults !== 1 ? '{n} adults' : '{n} adult', { n: h.adults }) + (h.kids ? ', ' + t(h.kids !== 1 ? '{n} kids' : '{n} kid', { n: h.kids }) : '')
  const meals = [h.plan_breakfast && t('{n} breakfasts', { n: h.breakfasts_per_week }), h.plan_lunch && t('{n} lunches', { n: h.lunches_per_week }), t('{n} dinners', { n: h.dinners_per_week }), h.plan_snacks && t('{n} snacks', { n: h.snacks_per_week })].filter(Boolean).join(', ')
  const items = [
    [0, t('Household'), people],
    [1, t('Budget'), `${money0(h.budget_weekly)} ${t('a week')}`],
    [3, t('Allergies'), h.allergens.length ? h.allergens.map((a) => t(ALLERGEN_LABELS[a] || a)).join(', ') : t('None')],
    [4, t('Diets'), h.diets.length ? h.diets.map((d) => t(DIET_LABELS[d] || d)).join(', ') : t('Everything')],
    [5, t('Tastes'), h.cuisines.length ? h.cuisines.slice(0, 2).map((c) => t(CUISINE_LABELS[c] || c)).join(', ') + (h.cuisines.length > 2 ? ` +${h.cuisines.length - 2}` : '') : t('Open to anything')],
    [6, t('Kitchen'), t('Up to {n} min', { n: h.max_cook_min })],
    [7, t('Meals'), meals],
    [8, t('Store'), h.store?.name?.replace(' (Demo)', '') || t('Not chosen')],
  ]
  return (
    <section aria-label={t('Your answers')} className="no-print mb-8 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><ListChecks className="size-5" /></span>
          <div>
            <div className="font-serif text-lg font-semibold leading-tight">{t('Your 10 answers shape this week')}</div>
            <div className="text-sm text-muted">{t('Tap any answer to change it, then re-plan.')}</div>
          </div>
        </div>
        <Link to="/setup?step=0" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-surface hover:bg-primary-strong">
          {t('Review all 10 questions')}<ArrowRight className="size-4" />
        </Link>
      </div>
      <div className="stagger mt-4 flex flex-wrap gap-2">
        {items.map(([step, k, v]) => (
          <Link key={step} to={`/setup?step=${step}`}
            className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-line-strong bg-bg px-3 py-1.5 text-sm transition hover:border-primary hover:bg-primary-soft">
            <span className="text-muted">{k}</span>
            <span className="truncate font-semibold">{v}</span>
            <ArrowRight className="size-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  )
}
