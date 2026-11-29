import {
  Apple, Beef, Building2, Carrot, Croissant, Fish, Milk, Package, Snowflake, UtensilsCrossed,
} from 'lucide-react'
import { useEffect, useState } from 'react'

// Local copies of Wikimedia Commons images live in /public/img/<kind>/<key>.jpg with their
// attribution in /img/credits.json. Anything not imported yet falls back to a clean icon tile.
let creditsPromise = null
export function loadCredits() {
  if (!creditsPromise) {
    creditsPromise = fetch('/img/credits.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  }
  return creditsPromise
}

export function useCredits() {
  const [c, setC] = useState(null)
  useEffect(() => { loadCredits().then(setC) }, [])
  return c
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

const CATEGORY_ICON = {
  Produce: Carrot, 'Meat & Seafood': Beef, 'Dairy & Eggs': Milk, Bakery: Croissant, Pantry: Package, Frozen: Snowflake,
}
const PROTEIN_ICON = { fish: Fish, shellfish: Fish }

const TONES = [
  'from-[#0f7d70] to-[#0b3b36]', 'from-[#b9471b] to-[#5c1f0c]', 'from-[#2a5d8f] to-[#14273d]',
  'from-[#8a6d1d] to-[#3b2e0b]', 'from-[#4d6b2a] to-[#1f2d11]', 'from-[#5b4a8a] to-[#241c3b]',
]

export default function FoodImg({ kind = 'recipes', k, category, protein, alt = '', className = '', rounded = 'rounded-xl', children }) {
  const credits = useCredits()
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const id = `${kind}/${slug(k || '')}`
  const credit = credits?.[id]
  const showImg = credit && !failed
  const tone = TONES[[...String(k || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length]
  const Icon = kind === 'cities' ? Building2
    : kind === 'products' ? CATEGORY_ICON[category] || Apple
    : PROTEIN_ICON[protein] || UtensilsCrossed
  return (
    <div className={`relative overflow-hidden ${rounded} ${className}`}>
      {showImg ? (
        <img
          src={`/img/${id}.jpg`} alt={alt} loading="lazy" onError={() => setFailed(true)} onLoad={() => setLoaded(true)}
          className={`img-fade absolute inset-0 size-full object-cover ${loaded ? 'loaded' : ''}`}
          title={`Photo: ${credit.artist}, ${credit.license} (Wikimedia Commons)`}
        />
      ) : (
        <div className={`absolute inset-0 grid place-items-center bg-gradient-to-br ${tone}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
          <Icon className="size-[38%] max-h-14 max-w-14 text-white/70" strokeWidth={1.5} aria-hidden />
        </div>
      )}
      {children}
    </div>
  )
}
