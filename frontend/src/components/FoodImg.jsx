import { useEffect, useState } from 'react'
import { CityArt, DishArt, IngredientArt } from './illustrations'

// Dishes and ingredients use the site's own illustrations (consistent, always available).
// Cities use a reviewed photo from /img/credits.json when one exists, otherwise a drawn postcard.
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

export default function FoodImg({ kind = 'recipes', k, category, group, alt = '', className = '', rounded = 'rounded-xl', vtName, children }) {
  const credits = useCredits()
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const id = `${kind}/${slug(k || '')}`
  const credit = kind === 'cities' ? credits?.[id] : null
  const label = alt ? { role: 'img', 'aria-label': alt } : {}
  return (
    <div className={`relative overflow-hidden ${rounded} ${className}`} data-dish={kind === 'recipes' ? k : undefined}
      style={vtName ? { viewTransitionName: vtName } : undefined} {...label}>
      {credit && !failed ? (
        <img
          src={credit.url || `/img/${id}.jpg`} alt={alt} loading="lazy" onError={() => setFailed(true)} onLoad={() => setLoaded(true)}
          className={`img-fade absolute inset-0 size-full object-cover ${loaded ? 'loaded' : ''}`}
          title={`Photo by ${credit.artist} on ${credit.source || 'Wikimedia Commons'}`}
        />
      ) : kind === 'recipes' ? (
        <DishArt k={k} className="absolute inset-0 size-full" />
      ) : kind === 'products' ? (
        <IngredientArt k={k} group={group} category={category} className="absolute inset-0 size-full" />
      ) : (
        <CityArt k={k} className="absolute inset-0 size-full" />
      )}
      {children}
    </div>
  )
}
