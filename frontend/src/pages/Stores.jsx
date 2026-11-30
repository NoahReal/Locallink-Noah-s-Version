import { Check, Clock, MapPin, Store as StoreIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import FoodImg from '../components/FoodImg'
import MapView from '../components/MapView'
import { Button, Card, Chip, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { useApp, useLoad } from '../lib/app'
import { t } from '../lib/i18n'

export default function Stores() {
  const { me } = useApp()
  const [params, setParams] = useSearchParams()
  const cities = useLoad(() => api('/cities'), [])
  const stores = useLoad(() => api('/stores'), [])
  const household = useLoad(() => (me?.role === 'customer' ? api('/household') : Promise.resolve(null)), [me?.role])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const cityId = params.get('city') ? +params.get('city') : null
  const storeId = params.get('store') ? +params.get('store') : null

  const byId = useMemo(() => Object.fromEntries((stores.data || []).map((s) => [s.id, s])), [stores.data])
  if (cities.loading || stores.loading) return <Spinner />
  if (cities.error || stores.error) return <ErrorBox error={cities.error || stores.error} />

  const sel = storeId ? byId[storeId] : null
  const activeCity = cityId || sel?.city_id || null
  const shown = (stores.data || []).filter((s) => !activeCity || s.city_id === activeCity)
  const city = cities.data.find((c) => c.id === activeCity)

  const choose = async (s) => {
    setBusy(true); setMsg(null)
    try { await api('/household', { method: 'PUT', body: { store_id: s.id } }); household.reload(); setMsg(`${s.name.replace(' (Demo)', '')} is now your store. Rebuild your week to use its deals.`) }
    catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHeader eyebrow={t("Proof of concept")} title={t("Stores across the Maritimes")}>
        Halifax first, plus every Maritime metro: {cities.data.length} cities and {stores.data.length} demo stores. Locations are approximate and the stores are fictional.
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Card className="p-3 self-start max-h-[640px] overflow-auto">
          <button onClick={() => setParams({})} className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${!activeCity ? 'bg-primary-soft text-primary' : 'hover:bg-surface-2'}`}>{t("All cities")}</button>
          {cities.data.map((c) => (
            <button key={c.id} onClick={() => setParams({ city: c.id })}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left ${activeCity === c.id ? 'bg-primary-soft text-primary' : 'hover:bg-surface-2'}`}>
              <span><span className="font-semibold">{c.name}</span> <span className="text-sm text-muted">{c.province}</span></span>
              <span className="text-xs text-muted">{c.stores.length} store{c.stores.length > 1 ? 's' : ''}</span>
            </button>
          ))}
        </Card>
        <div className="space-y-4">
          <MapView className="h-[440px]" maxZoom={13} showLabels={!!activeCity}
            markers={shown.map((s, i) => ({
              id: s.id, lat: s.lat, lng: s.lng, n: activeCity ? i + 1 : '', tone: s.id === storeId ? 'accent' : s.banner === 'Foodland' ? 'muted' : '',
              label: s.name.replace(' (Demo)', ''), tooltip: s.name, onClick: () => setParams({ store: s.id }),
            }))} />
          {city && (
            <Card className="overflow-hidden grid sm:grid-cols-[220px_1fr]">
              <FoodImg kind="cities" k={city.name} alt={city.name} className="h-40 sm:h-full" rounded="" />
              <div className="p-5">
                <div className="kicker">{city.province}</div>
                <h2 className="display text-3xl">{city.name}</h2>
                <p className="text-muted text-sm mt-1">Metro population about {city.population.toLocaleString()} (2021 census, approximate)</p>
              </div>
            </Card>
          )}
          <div className="stagger grid gap-3 sm:grid-cols-2">
            {shown.map((s) => {
              const mine = household.data?.store_id === s.id
              return (
                <Card key={s.id} className={`p-4 ${s.id === storeId ? 'ring-2 ring-accent' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold flex items-center gap-1.5"><StoreIcon className="size-4 text-primary" />{s.name}</div>
                      <div className="text-sm text-muted flex items-center gap-1 mt-0.5"><MapPin className="size-3" />{s.city}, {s.province}<Clock className="size-3 ml-2" />{s.hours}</div>
                    </div>
                    <Chip className={s.banner === 'Foodland' ? 'bg-maple-soft text-maple' : 'bg-primary-soft text-primary'}>{s.banner}</Chip>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Chip>{s.deal_count} live deals</Chip>
                    {s.markdown_count > 0 && <Chip className="bg-danger-soft text-danger">{s.markdown_count} Enjoy Tonight</Chip>}
                  </div>
                  {me?.role === 'customer' && (
                    <div className="mt-3">
                      {mine ? <Chip className="bg-ok-soft text-ok"><Check className="size-3" />{t("Your store")}</Chip>
                        : <Button size="sm" variant="ghost" busy={busy} onClick={() => choose(s)}>{t("Make this my store")}</Button>}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
          {msg && <p className="text-sm text-primary font-semibold">{msg}</p>}
        </div>
      </div>
    </div>
  )
}
