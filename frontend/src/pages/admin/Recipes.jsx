import { Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import { Card, Chip, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { CUISINE_LABELS, label } from '../../lib/format'
import { t } from '../../lib/i18n'

export default function Recipes() {
  const { data, loading, error } = useLoad(() => api('/admin/recipes'), [])
  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} />
  return (
    <div>
      <PageHeader eyebrow={t('Head office')} title={t('Recipe library')}>
        {t('{n} weeknight recipes, each ingredient mapped to a catalogue product so the planner can price it, check it and find safe swaps.', { n: data.length })}
      </PageHeader>
      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((r) => (
          <Link key={r.id} to={`/recipe/${r.id}`} className="card lift overflow-hidden hover:border-primary">
            <FoodImg k={r.key} protein={r.protein} alt={r.title} className="h-36" rounded="" />
            <div className="p-4">
              <div className="font-serif text-lg font-semibold leading-snug">{r.title}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                <Chip>{t(CUISINE_LABELS[r.cuisine] || label(r.cuisine))}</Chip>
                <Chip><Clock className="size-3" />{t('{n} min', { n: r.cook_min })}</Chip>
                <Chip className="bg-primary-soft text-primary">{t('Planned {n}×', { n: r.times_planned })}</Chip>
              </div>
              <p className="mt-2 text-xs text-muted line-clamp-2">{r.ingredients.join(', ')}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
