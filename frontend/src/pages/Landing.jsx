import { BadgePercent, ChefHat, Flame, HeartHandshake, MapPin, ShieldCheck, Sparkles, Store, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImg from '../components/FoodImg'
import MapView from '../components/MapView'
import SearchBox from '../components/SearchBox'
import { Card } from '../components/ui'
import { APP_NAME, APP_TAGLINE } from '../config'
import { api } from '../lib/api'
import { useLoad } from '../lib/app'

const TABS = [
  { id: 'plan', label: 'Plan my week', icon: Sparkles, to: '/login' },
  { id: 'deals', label: 'Deals near me', icon: BadgePercent, to: '/login' },
  { id: 'tonight', label: 'Tonight', icon: Flame, to: '/login' },
  { id: 'stores', label: 'Stores', icon: Store, to: '/stores' },
]

export default function Landing() {
  const [tab, setTab] = useState('plan')
  const nav = useNavigate()
  const stores = useLoad(() => api('/stores'), [])
  return (
    <div className="-mt-8 -mx-4">
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <FoodImg kind="cities" k="_hero" alt="" className="anim-hero-bg absolute inset-0 -z-10" rounded="" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0d181e]/75 via-[#0d181e]/55 to-[#0d181e]/95" />
        <div className="anim-page mx-auto max-w-5xl px-4 pt-16 pb-24 text-center text-white">
          <span className="inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold backdrop-blur">{APP_TAGLINE}</span>
          <h1 className="mt-6 text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] drop-shadow-lg">
            Skip the flyer hunt,<br />not the good deals
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/85">
            Personalized weeknight dinners built from this week's local Sobeys deals, your budget, and your
            family's allergies, plus one shopping list sorted by aisle.
          </p>
          <div role="tablist" className="mx-auto mt-10 inline-flex flex-wrap justify-center gap-1 rounded-full bg-black/35 p-1.5 backdrop-blur">
            {TABS.map((t) => (
              <button
                key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold transition ${tab === t.id ? 'bg-[#0d181e] text-[#3fd1bd]' : 'text-white/90 hover:bg-white/10'}`}
              >
                <t.icon className="size-4" /> {t.label}
              </button>
            ))}
          </div>
          <div className="mx-auto mt-5 flex max-w-3xl flex-col sm:flex-row gap-3 text-ink">
            {tab === 'stores' ? (
              <SearchBox big placeholder="Find a store: try Halifax, Moncton or Summerside" />
            ) : (
              <button onClick={() => nav('/login')} className="flex h-16 flex-1 items-center gap-3 rounded-2xl border-2 border-primary/70 bg-surface px-5 text-left text-lg text-muted">
                <Sparkles className="size-5 text-primary" />
                {tab === 'plan' ? 'Answer 10 quick questions → get your week' : tab === 'deals' ? "See this week's flyer + Scene+ offers" : "Today's 'Enjoy Tonight' markdowns → dinner ideas"}
              </button>
            )}
            <Link to={TABS.find((t) => t.id === tab).to} className="h-16 shrink-0 rounded-2xl bg-accent px-8 text-lg font-bold text-white grid place-items-center hover:bg-accent-strong">
              {tab === 'stores' ? 'Browse map' : 'Get started'}
            </Link>
          </div>
        </div>
      </section>

      {/* VALUE CARDS (overlapping the hero, as on LocalLink) */}
      <section className="stagger relative z-10 mx-auto -mt-12 grid max-w-6xl gap-4 px-4 sm:grid-cols-3">
        {[
          { icon: ChefHat, t: 'Skip the generic meal plan', d: 'Built around who is at your table: budget, allergies, diets, time, pantry and taste.' },
          { icon: BadgePercent, t: 'Deals first, waste last', d: 'Flyer, Scene+ and same-day markdowns, with ingredients reused across the week.' },
          { icon: ShieldCheck, t: 'Safe by design', d: 'Allergen checks use human-verified product data, never unvetted AI guesses.' },
        ].map((c) => (
          <Card key={c.t} className="p-5">
            <c.icon className="size-6 text-primary" />
            <h3 className="mt-3 font-bold text-lg">{c.t}</h3>
            <p className="mt-1 text-muted">{c.d}</p>
          </Card>
        ))}
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="eyebrow">How it works</div>
        <h2 className="mt-2 text-3xl font-extrabold">From flyer to family table in three steps</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ['1', 'Tell us about your table', '10 quick questions: people, budget, allergies, diets, cuisines, cook time, pantry, store and priorities.'],
            ['2', 'We build your week', "Our planner reads your store's live deals and stock, then builds 3–7 dinners with a reason for every pick."],
            ['3', 'Shop it in one pass', 'One list sorted by aisle with deal prices, safe swaps if a shelf is empty, and a printable version.'],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white font-bold">{n}</span>
              <div><h3 className="font-bold">{t}</h3><p className="text-muted mt-1">{d}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* MAP */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <div className="eyebrow">Proof of concept footprint</div>
            <h2 className="mt-2 text-3xl font-extrabold">Every Maritime metro, Halifax first</h2>
            <p className="text-muted mt-1">{stores.data?.length || 24} demo stores across 11 cities in Nova Scotia, New Brunswick and PEI.</p>
          </div>
          <Link to="/stores" className="inline-flex items-center gap-2 font-semibold text-primary"><MapPin className="size-4" /> Open the store map</Link>
        </div>
        <MapView
          className="h-[420px]" showLabels={false} maxZoom={8}
          markers={(stores.data || []).map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, n: '', tone: s.banner === 'Foodland' ? 'accent' : '', tooltip: s.name }))}
        />
      </section>

      {/* ROLES */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="eyebrow">One system, three views</div>
        <h2 className="mt-2 text-3xl font-extrabold">Built for shoppers, teammates and head office</h2>
        <div className="stagger mt-6 grid gap-4 md:grid-cols-3">
          {[
            { icon: Users, t: 'Shoppers', d: 'A week of dinners that fits the budget, allergy-safe swaps, and "what can I make tonight?" from markdowns.' },
            { icon: HeartHandshake, t: 'Store teammates', d: 'Restock Pulse: anonymous empty-shelf signals become a priority queue. Planned demand shows what to pull from the backroom.' },
            { icon: Store, t: 'Head office', d: 'Publish deals, verify allergen data, and see shrink avoided, basket lift and local share, aggregated and privacy-safe.' },
          ].map((c) => (
            <Card key={c.t} className="lift p-6">
              <c.icon className="size-7 text-accent" />
              <h3 className="mt-3 text-xl font-bold">{c.t}</h3>
              <p className="mt-1 text-muted">{c.d}</p>
            </Card>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link to="/login" className="inline-flex h-12 items-center rounded-full bg-primary px-8 text-lg font-bold text-white hover:bg-primary-strong">
            Try the {APP_NAME} demo
          </Link>
        </div>
      </section>
    </div>
  )
}
