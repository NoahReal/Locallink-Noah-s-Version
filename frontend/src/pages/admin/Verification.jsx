import { Check, CheckCheck, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import FoodImg from '../../components/FoodImg'
import { Button, Card, Chip, Empty, ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/app'
import { ALLERGEN_LABELS, DIET_LABELS } from '../../lib/format'
import { t } from '../../lib/i18n'

export default function Verification() {
  const { data, loading, error, reload } = useLoad(() => api('/admin/verification'), [])
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)

  const run = async (key, fn) => { setBusy(key); setErr(null); try { await fn(); await reload() } catch (e) { setErr(e) } finally { setBusy(null) } }

  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <div>
      <PageHeader eyebrow={t('Human oversight')} title={t('Allergen & diet verification')}>
        {t("New supplier claims wait here. Until a person approves them, the product is left out of every plan for households with allergies or diets. Approve a tag if the spec sheet confirms it. Reject a \"contains\" claim that's wrong.")}
      </PageHeader>
      <ErrorBox error={err} />
      {data.length === 0 ? <Card><Empty icon={ShieldCheck} title={t('Queue is clear')}>{t('Every product tag has been reviewed.')}</Empty></Card> : (
        <div className="stagger space-y-4">
          {data.map((row) => (
            <Card key={row.product.id} className="p-5">
              <div className="flex flex-wrap items-center gap-4">
                <FoodImg kind="products" k={row.product.key} category={row.product.category} group={row.product.swap_group || row.product.group} className="size-16 shrink-0" rounded="rounded-xl" />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-lg">{row.product.name}</div>
                  <div className="text-sm text-muted">{t(row.source)} · {t(row.recipes_affected !== 1 ? 'used in {n} recipes' : 'used in {n} recipe', { n: row.recipes_affected })}</div>
                </div>
                <Button variant="soft" busy={busy === `all${row.product.id}`} onClick={() => run(`all${row.product.id}`, () => api(`/admin/verification/product/${row.product.id}/approve-all`, { method: 'POST' }))}>
                  <CheckCheck className="size-4" />{t('Approve all')}
                </Button>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {row.tags.map((tag) => (
                  <div key={tag.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                    <div>
                      <Chip className={tag.tag_type === 'allergen' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'}>{tag.tag_type === 'allergen' ? t('Contains') : t('Suitable for')}</Chip>
                      <div className="font-semibold mt-1">{t(tag.tag_type === 'allergen' ? ALLERGEN_LABELS[tag.tag] : DIET_LABELS[tag.tag])}</div>
                    </div>
                    <div className="flex gap-1">
                      <button aria-label={t('Approve {tag}', { tag: tag.tag })} disabled={!!busy} onClick={() => run(tag.id, () => api(`/admin/verification/${tag.id}`, { method: 'POST', body: { approve: true } }))} className="grid size-9 place-items-center rounded-lg bg-ok-soft text-ok"><Check className="size-4" /></button>
                      <button aria-label={t('Reject {tag}', { tag: tag.tag })} disabled={!!busy} onClick={() => run(tag.id, () => api(`/admin/verification/${tag.id}`, { method: 'POST', body: { approve: false } }))} className="grid size-9 place-items-center rounded-lg bg-danger-soft text-danger"><X className="size-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
