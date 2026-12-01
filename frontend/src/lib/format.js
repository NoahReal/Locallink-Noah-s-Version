import { getLang } from './i18n'

// the app's language setting (the <html lang> attribute is fr-CA and is set a moment after the first render)
const isFr = () => getLang() === 'fr'
const NBSP = '\u00a0'
const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, isFr() ? NBSP : ',')
/** $1,234.50 in English, 1 234,50 $ in French (Canadian conventions). */
export const money = (n) => {
  if (n == null) return 'n/a'
  const neg = Number(n) < 0
  const [w, c] = Math.abs(Number(n)).toFixed(2).split('.')
  return (neg ? '-' : '') + (isFr() ? `${group(w)},${c}${NBSP}$` : `$${group(w)}.${c}`)
}
export const money0 = (n) => {
  if (n == null) return 'n/a'
  const w = group(String(Math.round(Math.abs(Number(n)))))
  return (Number(n) < 0 ? '-' : '') + (isFr() ? `${w}${NBSP}$` : `$${w}`)
}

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
  greek: 'Greek', thai: 'Thai-inspired', chinese: 'Chinese-style',
  pasta: 'Pasta night', soups_stews: 'Soups & stews', tacos: 'Taco & burrito night', bbq_grill: 'BBQ & grill',
  one_pan: 'Sheet-pan & one-pot', bowls: 'Rice & grain bowls', breakfast_dinner: 'Breakfast for dinner',
  meatless: 'Meatless favourites', spicy: 'A bit spicy', seafood_night: 'Fish & seafood',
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
