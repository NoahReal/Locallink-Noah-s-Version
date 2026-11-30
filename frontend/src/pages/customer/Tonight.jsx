import { useEffect, useState } from 'react'
import { Clock, Flame, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import FoodImg from '../../components/FoodImg'
import { Card, Chip, Empty, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { money, timeLeft } from '../../lib/format'
import { t } from '../../lib/i18n'
import { motion } from 'motion/react'

/** Live "until close" countdown, ticking every second. */
function Countdown({ to, fallback }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const end = new Date(to.endsWith('Z') || to.includes('+') ? to : to + 'Z').getTime()
  if (!Number.isFinite(end)) return <span>{fallback}</span>
  const s = Math.max(0, Math.floor((end - now) / 1000))
  if (s === 0) return <span>{t('ended')}</span>
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return (
    <span className="num tabular-nums" aria-label={t('{h} h {m} min until close', { h, m })}>
      {t('until close')} {h}:{String(m).padStart(2, '0')}:<motion.span key={sec} initial={{ opacity: 0.3, y: -3 }} animate={{ opacity: 1, y: 0 }} className="inline-block">{String(sec).padStart(2, '0')}</motion.span>
    </span>
  )
}

export default function Tonight() {
  const { data, loading, error, reload } = useLoad(() => api('/tonight'), [])
  if (loading) return <Spinner label={t("Checking today's markdowns…")} />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <div>
      <PageHeader eyebrow={data.store.name.replace(' (Demo)', '')} title={t("What can I make tonight?")}>{t("Fresh meat, seafood, produce and bakery items marked down today, matched to quick dinners that fit your household.")}</PageHeader>
      <h2 className="font-serif text-lg font-semibold mb-3 flex items-center gap-2"><Zap className="size-5 text-danger" />{t("Enjoy Tonight markdowns")}</h2>
      <div className="stagger flex gap-3 overflow-x-auto pb-2 mb-8">
        {data.markdowns.length === 0 && <p className="text-muted">{t("No markdowns posted yet today. Check back after 4 pm.")}</p>}
        {data.markdowns.map((m) => (
          <Card key={m.id} className="min-w-[220px] p-3 flex gap-3 items-center">
            <FoodImg kind="products" k={m.product.key} category={m.product.category} group={m.product.swap_group || m.product.group} className="size-14 shrink-0" rounded="rounded-lg" />
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate">{m.product.name}</div>
              <div className="text-sm"><b className="num">{money(m.deal_price)}</b> <span className="text-muted line-through num">{money(m.regular_price)}</span></div>
              <div className="text-xs text-danger font-semibold flex items-center gap-1"><Clock className="size-3" />{m.pct_off}% off · <Countdown to={m.ends_at} fallback={timeLeft(m.ends_at)} /></div>
            </div>
          </Card>
        ))}
      </div>
      <h2 className="font-serif text-lg font-semibold mb-3 flex items-center gap-2"><Flame className="size-5 text-accent" />{t("Dinner ideas")}</h2>
      {data.ideas.length === 0 ? <Card><Empty icon={Flame} title={t("Nothing safe to suggest yet")}>{t("None of today's markdowns fit your allergy and diet settings. That's the filter doing its job.")}</Empty></Card> : (
        <div className="stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.ideas.map((i) => (
            <Link key={i.recipe.id} to={`/recipe/${i.recipe.id}`} className="card lift overflow-hidden hover:border-primary">
              <FoodImg k={i.recipe.key} protein={i.recipe.protein} alt={i.recipe.title} className="h-44" rounded="" />
              <div className="p-4">
                <div className="font-serif text-lg font-semibold leading-snug">{i.recipe.title}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Chip><Clock className="size-3" />{i.recipe.cook_min} min</Chip>
                  <Chip>{money(i.cost)}</Chip>
                  {i.saved > 0 && <Chip className="bg-ok-soft text-ok">Save {money(i.saved)}</Chip>}
                </div>
                <div className="mt-3 text-sm text-muted">Uses: {i.markdowns.map((m) => m.name).join(', ')}</div>
                {i.swaps.length > 0 && <div className="mt-1 text-xs text-info">{t('Safe swaps:')} {i.swaps.join('; ')}</div>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
