import {
  Apple, Beef, Building2, Carrot, Croissant, Fish, Milk, Package, Snowflake, UtensilsCrossed,
} from 'lucide-react'
import { useEffect, useState } from 'react'

// Local copies of licensed photos live in /public/img/<kind>/<key>.jpg with their attribution
// in /img/credits.json (shown on the Credits page). Anything missing falls back to an icon tile.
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

// palette-matched placeholder tiles (forest, terracotta, mustard, sage, slate, clay)
const TONES = [
  'from-[#2c5a45] to-[#1a3a2b]', 'from-[#c4573a] to-[#8e3420]', 'from-[#b88a2a] to-[#7d5c14]',
  'from-[#7c9a7e] to-[#4e6b51]', 'from-[#51606b] to-[#2f3a42]', 'from-[#a8745a] to-[#6e4633]',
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
          src={credit.url || `/img/${id}.jpg`} alt={alt} loading="lazy" onError={() => setFailed(true)} onLoad={() => setLoaded(true)}
          className={`img-fade absolute inset-0 size-full object-cover ${loaded ? 'loaded' : ''}`}
          title={`Photo by ${credit.artist} on ${credit.source || 'Wikimedia Commons'}`}
        />
      ) : (
        <div className={`absolute inset-0 grid place-items-center bg-gradient-to-br ${tone}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
          <Icon className="size-[34%] max-h-12 max-w-12 text-white/75" strokeWidth={1.25} aria-hidden />
        </div>
      )}
      {children}
    </div>
  )
}
