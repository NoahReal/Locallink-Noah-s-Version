import { ArrowRight, Loader2, MapPin, PlayCircle, ListChecks } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStartTour } from '../components/DemoTour'
import FoodImg from '../components/FoodImg'
import { APP_BYLINE, APP_NAME } from '../config'
import { api } from '../lib/api'
import { useApp, useLoad } from '../lib/app'
import { t } from '../lib/i18n'
import { STEPS } from './customer/steps'
const RegionMap = lazy(() => import('../components/RegionMap')) // Leaflet loads only when the map is shown
import { BANNERS, BANNER_ORDER } from '../lib/banners'
import { useDirectory } from '../lib/directory'
import { DealCard, DealOut, Parallax, PriceTagSwing, StoryLoop, WordReveal } from '../components/HeroMotion'

const SAMPLE_WEEK = [
  { day: 'Mon', k: 'pei_mussels', title: 'PEI mussels in garlic butter', note: 'Mussels 30% off tonight', protein: 'shellfish' },
  { day: 'Tue', k: 'pork_chops_apples', title: 'Maple pork chops, Valley apples', note: 'Uses the syrup again Thursday' },
  { day: 'Wed', k: 'chickpea_curry', title: 'Chickpea & spinach curry', note: 'Peanut-free, checked' },
  { day: 'Thu', k: 'salmon_maple', title: 'Maple-glazed Atlantic salmon', note: 'Local, on the flyer', protein: 'fish' },
  { day: 'Fri', k: 'veggie_pizza', title: 'Homemade veggie pizza', note: 'Kid-approved' },
]

const REGIONS = [
  { key: 'atlantic', name: 'Atlantic Canada', provinces: ['NS', 'NB', 'PE', 'NL'] },
  { key: 'quebec', name: 'Quebec', provinces: ['QC'] },
  { key: 'ontario', name: 'Ontario', provinces: ['ON'] },
  { key: 'prairies', name: 'Prairies', provinces: ['MB', 'SK', 'AB'] },
  { key: 'bc', name: 'British Columbia', provinces: ['BC'] },
]

/** One map per region of Canada: every real Empire store as a banner-coloured dot, pilots as larger pins. */
function StoreRegions({ pilots }) {
  const dir = useDirectory()
  const [region, setRegion] = useState('atlantic')
  const byRegion = useMemo(() => Object.fromEntries(REGIONS.map((r) => [r.key, (dir.stores || []).filter((s) => r.provinces.includes(s.province))])), [dir.stores])
  const R = REGIONS.find((r) => r.key === region)
  const list = byRegion[region] || []
  const towns = new Set(list.filter((s) => s.city).map((s) => `${s.city}|${s.province}`)).size
  const banners = BANNER_ORDER.map((b) => [b, list.filter((s) => s.banner === b).length]).filter(([, n]) => n)
  const regionPilots = region === 'atlantic' ? pilots : []
  return (
    <div>
      <div role="tablist" aria-label={t('Region')} className="mb-3 flex flex-wrap gap-1.5">
        {REGIONS.map((r) => (
          <button key={r.key} role="tab" aria-selected={region === r.key} onClick={() => setRegion(r.key)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${region === r.key ? 'bg-primary text-surface' : 'bg-surface-2 text-muted hover:text-ink'}`}>
            {t(r.name)} <span className={region === r.key ? 'opacity-75' : 'opacity-60'}>{byRegion[r.key]?.length || ''}</span>
          </button>
        ))}
      </div>
      {dir.loading ? <div className="h-[420px] rounded-2xl bg-surface-2" /> : (
        <Suspense fallback={<div className="h-[420px] rounded-2xl bg-surface-2" />}>
          <RegionMap stores={list} pilots={regionPilots} regionKey={region} />
        </Suspense>
      )}
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {t('{region}: {n} stores in {m} towns and cities.', { region: t(R.name), n: list.length, m: towns })}
        {regionPilots.length > 0 && ` ${t('The red squares are the {n} pilot stores.', { n: regionPilots.length })}`}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {banners.map(([b, n]) => (
          <span key={b} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: BANNERS[b].color }} />{BANNERS[b].name} {n}</span>
        ))}
      </div>
    </div>
  )
}

export default function Landing() {
  const stores = useLoad(() => api('/stores'), [])
  const tour = useStartTour()
  const { guest } = useApp()
  const nav = useNavigate()
  const [guestBusy, setGuestBusy] = useState(false)
  const asGuest = async () => {
    setGuestBusy(true)
    try { await guest(); nav('/plan') } finally { setGuestBusy(false) }
  }
  return (
    <div className="-mt-8 -mx-4">
      {/* HERO: editorial split */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-14 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div className="anim-page">
          <div className="kicker">{t('{name} by Sobeys · made for Maritime kitchens', { name: APP_NAME })}</div>
          <h1 className="display mt-5 text-5xl sm:text-6xl lg:text-[4.4rem]">
            <WordReveal text={t("Dinner, planned around")} />{' '}
            <PriceTagSwing delay={0.75}><em className="text-accent"><WordReveal text={t("what's on sale")} delay={0.2} /></em></PriceTagSwing>{' '}
            <WordReveal text={t("this week.")} delay={0.4} />
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            {t("Tell us who's at your table. {name} reads this week's deals at your local Sobeys or Foodland and plans your week, dinners and, if you like, breakfasts, lunches and snacks, inside your budget and around your family's allergies, with one shopping list in aisle order.", { name: APP_NAME })}
          </p>
          <div className="mt-8">
            <Link to="/start" className="group inline-flex h-14 items-center gap-3 rounded-xl bg-accent px-7 text-lg font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-accent-strong hover:shadow-lg">
              <ListChecks className="size-5" />{t('Start the 10 questions')}<ArrowRight className="size-5 transition group-hover:translate-x-1" />
            </Link>
            <p className="mt-2 text-sm text-muted">{t('About 3 minutes. No account needed, and you can change any answer later.')}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
              <button onClick={tour.start} disabled={tour.busy || guestBusy} className="inline-flex items-center gap-1.5 text-primary hover:underline disabled:opacity-60">
                {tour.busy ? <Loader2 className="size-4 animate-spin" /> : <PlayCircle className="size-4" />}{t('Take the 2-minute tour')}
              </button>
              <button onClick={asGuest} disabled={tour.busy || guestBusy} className="inline-flex items-center gap-1.5 text-primary hover:underline disabled:opacity-60">
                {guestBusy ? <Loader2 className="size-4 animate-spin" /> : null}{t('Or see an example family')}<ArrowRight className="size-4" />
              </button>
            </div>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
            {[['10', 'quick questions'], ['5 min', 'to a full week'], ['11', 'Maritime cities']].map(([n, l]) => (
              <div key={l}><dt className="sr-only">{t(l)}</dt><dd className="font-serif text-3xl font-semibold">{n}</dd><dd className="text-sm text-muted">{t(l)}</dd></div>
            ))}
          </dl>
        </div>
        {/* photo collage */}
        <div className="anim-rise relative h-[440px] sm:h-[520px]">
          <Parallax speed={0.35} className="absolute right-0 top-0 h-[62%] w-[72%]">
            <FoodImg k="pei_mussels" alt="PEI mussels" className="zoom-img h-full w-full border-2 border-ink/80 shadow-xl" rounded="rounded-2xl" />
          </Parallax>
          <Parallax speed={0.12} className="absolute bottom-0 left-0 w-[58%] min-w-[250px]">
            <StoryLoop className="shadow-xl ring-8 ring-bg" />
          </Parallax>
          <div className="card anim-rise absolute bottom-6 right-2 w-56 p-4 [animation-delay:.5s]">
            <div className="font-serif italic text-sm text-accent">{t("Tonight at Spring Garden")}</div>
            <div className="mt-1 font-semibold leading-snug">{t("PEI mussels, 30% off until close")}</div>
            <div className="mt-2 text-sm text-muted">{t("Suggested: mussels in garlic butter · 20 min")}</div>
          </div>
        </div>
      </section>

      {/* THE 10 QUESTIONS: the way in */}
      <section id="questions" className="border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="kicker">{t('Start here')}</div>
              <h2 className="display mt-3 text-3xl sm:text-4xl">{t('Ten questions, one week planned for you.')}</h2>
              <p className="mt-3 max-w-2xl text-muted">{t('Every plan starts with these. Pick any question to jump straight in.')}</p>
            </div>
            <Link to="/start" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-semibold text-surface hover:bg-primary-strong">
              {t('Start at question 1')}<ArrowRight className="size-4" />
            </Link>
          </div>
          <ol className="stagger mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((q, i) => (
              <li key={q.key}>
                <Link to={`/start?step=${i}`} className="lift group flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition hover:border-primary">
                  <span className="font-serif text-3xl font-semibold text-accent num">{i + 1}</span>
                  <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">{t(q.side)}</span>
                  <span className="mt-2 font-semibold leading-snug">{t(q.title)}</span>
                  <span className="mt-auto pt-3 text-sm font-semibold text-primary opacity-0 transition group-hover:opacity-100">{t('Answer')} <ArrowRight className="inline size-3.5" /></span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* SAMPLE WEEK: menu board */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="kicker">{t("A week, written for you")}</div>
              <h2 className="display mt-3 text-3xl sm:text-4xl">{t('Five dinners, each with its reason.')}</h2>
            </div>
            <p className="max-w-md text-muted">{t("An example week for a Halifax family of four with a peanut allergy. Every dinner comes with the reason it was picked.")}</p>
          </div>
          <DealOut className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {SAMPLE_WEEK.map((m, i) => (
              <DealCard key={m.day} i={i}>
                <FoodImg k={m.k} alt={m.title} className="zoom-img aspect-[4/5] border-2 border-ink/80" rounded="rounded-xl" />
                <div className="mt-3 font-serif italic text-accent">{t(m.day)}</div>
                <div className="font-serif text-lg font-semibold leading-snug">{t(m.title)}</div>
                <div className="mt-1 text-sm text-muted">{t(m.note)}</div>
              </DealCard>
            ))}
          </DealOut>
        </div>
      </section>

      {/* HOW IT WORKS: numbered editorial columns */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16">
        <div className="kicker">{t("How it works")}</div>
        <h2 className="display mt-3 text-3xl sm:text-4xl">{t("From flyer to family table")}</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {[
            ['Tell us about your table', "Ten short questions: who you feed, your budget, allergies, diets, favourite cuisines, how long you can cook, what's already in the pantry, your store and what matters most."],
            ['We read the store, then plan', "Flyer prices, Scene+ offers, same-day markdowns and what's in stock at your store, matched to recipes your household can safely eat. Ingredients get reused across the week."],
            ['Shop it in one pass', 'One list in aisle order with deal prices. If a shelf is empty, you get a safe swap and the store team gets a heads-up.'],
          ].map(([title, d], i) => (
            <div key={title} className="border-t-2 border-ink pt-5">
              <div className="font-serif text-5xl font-semibold text-accent">{i + 1}</div>
              <h3 className="mt-3 font-serif text-xl font-semibold">{t(title)}</h3>
              <p className="mt-2 leading-relaxed text-muted">{t(d)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* PRINCIPLES */}
      <section className="bg-primary text-surface">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 md:grid-cols-[1fr_1.4fr]">
          <div>
            <div className="font-serif italic opacity-80">{t("Our promise")}</div>
            <h2 className="display mt-3 text-3xl sm:text-4xl">{t("Care you can check.")}</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            {[
              ['Allergies are a hard stop', 'We only trust product data a person has verified. Anything awaiting review stays out of your plan.'],
              ['Your budget is real', "If this week's deals can't fit it, we say so instead of hiding the overage."],
              ['Local, made visible', 'Atlantic-grown and Atlantic-made products are marked, and favoured if you ask.'],
              ['Private by default', 'Store teams only ever see totals, never who planned what.'],
            ].map(([title, d]) => (
              <div key={title}><h3 className="font-semibold text-lg">{t(title)}</h3><p className="mt-1 opacity-75 leading-relaxed">{t(d)}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* SOBEYS VALUES */}
      <section className="mx-auto max-w-7xl px-4 pt-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <div className="kicker">{t("A family nurturing families")}</div>
            <h2 className="display mt-3 text-3xl sm:text-4xl">{t("Built on Sobeys' values.")}</h2>
            <p className="mt-4 text-muted leading-relaxed">
              {t('{name} plugs into what Sobeys already runs: your local store\'s flyer, Scene+ offers, "Enjoy Tonight" markdowns, Compliments products, and Voilà for delivery or pickup.', { name: APP_NAME })}
            </p>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
            {[
              ['Customer-Driven', 'Plans start from each household\'s real limits: budget, allergies, time and taste. Every pick explains itself.'],
              ['Community-Engaged', 'Atlantic-grown and Atlantic-made products are marked and favoured, and markdowns rescue food before it\'s wasted.'],
              ['People-Powered', 'Teammates get a ranked restock queue and planned demand, so fewer aisle walks and fewer empty shelves.'],
              ['Results-Oriented', 'Deals become full baskets, markdowns sell through, and head office sees shrink avoided and savings delivered.'],
            ].map(([title, d]) => (
              <div key={title} className="bg-surface p-6">
                <dt className="font-serif text-xl font-semibold">{t(title)}</dt>
                <dd className="mt-2 text-muted leading-relaxed">{t(d)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* MAP */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:items-center">
          <div>
            <div className="kicker">{t("Where it runs")}</div>
            <h2 className="display mt-3 text-3xl sm:text-4xl">{t("Plan from any Empire store in Canada.")}</h2>
            <p className="mt-4 text-muted leading-relaxed">
              {t('Pick any of more than 1,100 Sobeys, Foodland, IGA, Safeway, FreshCo and other Empire stores in more than 360 towns and cities. The {n} pilot stores across Halifax, Moncton, Saint John, Fredericton, Sydney, Charlottetown, Truro, New Glasgow, Bathurst, Amherst and Summerside add same-day markdowns.', { n: stores.data?.length || 24 })}
            </p>
            <Link to="/stores" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary"><MapPin className="size-4" />{t("Find your store")}</Link>
          </div>
          <StoreRegions pilots={stores.data || []} />
        </div>
      </section>

      {/* ROLES */}
      <section className="border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="kicker">{t("One system, three views")}</div>
          <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            {[
              ['Shoppers', 'A week of dinners that fits the budget, allergy-safe swaps, and "what can I make tonight?" from markdowns.'],
              ['Store teammates', 'Empty-shelf taps become a ranked restock queue, and planned demand shows what to pull from the backroom.'],
              ['Head office', 'Publish deals, verify allergen data, and track shrink avoided, savings and local share, all aggregated.'],
            ].map(([title, d]) => (
              <div key={title} className="bg-surface p-7">
                <h3 className="font-serif text-2xl font-semibold">{t(title)}</h3>
                <p className="mt-2 text-muted leading-relaxed">{t(d)}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Link to="/login" className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-7 text-[1.05rem] font-semibold text-surface hover:bg-primary-strong">{t("Try the demo")} <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
