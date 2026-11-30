export const money = (n) => (n == null ? 'n/a' : `$${Number(n).toFixed(2)}`)
export const money0 = (n) => (n == null ? 'n/a' : `$${Math.round(Number(n))}`)

export const ALLERGEN_LABELS = {
  peanut: 'Peanut', tree_nut: 'Tree nuts', milk: 'Milk', egg: 'Egg', gluten: 'Gluten / wheat', soy: 'Soy',
  fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame', mustard: 'Mustard',
}
export const DIET_LABELS = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', pescatarian: 'Pescatarian', halal: 'Halal', no_pork: 'No pork',
}
export const CUISINE_LABELS = {
  american: 'Diner classics', asian: 'Asian', canadian: 'Canadian comfort', indian: 'Indian', italian: 'Italian',
  maritime: 'Maritime & seafood', mediterranean: 'Mediterranean', mexican: 'Mexican', middle_eastern: 'Middle Eastern',
}
export const label = (s) => (s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export const DEAL = {
  markdown: { label: 'Enjoy Tonight', short: 'Tonight', cls: 'bg-accent-soft text-accent' },
  flyer: { label: 'Flyer', short: 'Flyer', cls: 'bg-primary-soft text-primary' },
  scene_plus: { label: 'Scene+', short: 'Scene+', cls: 'bg-gold-soft text-gold' },
}

export const ORIGIN = {
  local_atlantic: { label: 'Atlantic local', short: 'Atlantic local', cls: 'bg-maple-soft text-maple' },
  canadian: { label: 'Canadian', short: 'Canadian', cls: 'bg-surface-2 text-muted' },
  import: { label: 'Imported', short: 'Imported', cls: 'bg-surface-2 text-muted' },
}

export function timeLeft(iso) {
  if (!iso) return ''
  const ms = new Date(iso) - new Date()
  if (ms <= 0) return 'ended'
  const h = Math.floor(ms / 3.6e6)
  if (h >= 24) return `${Math.floor(h / 24)}d left`
  if (h >= 1) return `${h}h left`
  return `${Math.max(1, Math.round(ms / 6e4))}m left`
}

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function weekDates(weekStartIso) {
  const d0 = new Date(weekStartIso + 'T12:00:00')
  return [...Array(7)].map((_, i) => {
    const d = new Date(d0); d.setDate(d0.getDate() + i)
    return d.toLocaleDateString(document.documentElement.lang === 'fr' ? 'fr-CA' : 'en-CA', { month: 'short', day: 'numeric' })
  })
}
