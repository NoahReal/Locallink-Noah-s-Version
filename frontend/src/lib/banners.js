// Empire Company / Sobeys Inc. store banners shown on the store locator.
// Colours are our own palette for telling banners apart on the map, not the banners' brand colours.
export const BANNERS = {
  sobeys: { name: 'Sobeys', color: '#1f6b4a', kind: 'grocery', region: 'Across Canada',
    blurb: 'The full-service flagship, founded in Stellarton, Nova Scotia, in 1907.' },
  foodland: { name: 'Foodland', color: '#c8701c', kind: 'grocery', region: 'Atlantic Canada and Ontario',
    blurb: 'Smaller-town community grocers, many owned and run by local families.' },
  safeway: { name: 'Safeway', color: '#b0302a', kind: 'grocery', region: 'Western Canada',
    blurb: 'Full-service grocery across the West, part of the Sobeys family since 2013.' },
  iga: { name: 'IGA', color: '#c2185b', kind: 'grocery', region: 'Quebec and New Brunswick',
    blurb: 'Quebec\'s neighbourhood grocer, and the banner behind IGA.net online orders.' },
  freshco: { name: 'FreshCo', color: '#5f8f1c', kind: 'grocery', region: 'Ontario and Western Canada',
    blurb: 'The discount banner: low prices on fresh food, including the Chalo! FreshCo stores.' },
  thrifty: { name: 'Thrifty Foods', color: '#17808a', kind: 'grocery', region: 'Vancouver Island and BC',
    blurb: 'A Victoria original known for local and fresh, part of the family since 2007.' },
  farmboy: { name: 'Farm Boy', color: '#7a5230', kind: 'grocery', region: 'Ontario',
    blurb: 'Fresh-focused Ontario grocer that began as a single produce stand in Cornwall.' },
  longos: { name: "Longo's", color: '#2b4c8c', kind: 'grocery', region: 'Greater Toronto',
    blurb: 'A family grocer in the Toronto area since 1956, and the team behind Grocery Gateway.' },
  tradition: { name: 'Marché Tradition', color: '#8a5a9c', kind: 'grocery', region: 'Quebec',
    blurb: 'Independent neighbourhood markets supplied by Sobeys in Quebec.' },
  lawtons: { name: 'Lawtons Drugs', color: '#5a4aa0', kind: 'pharmacy', region: 'Atlantic Canada',
    blurb: 'Pharmacies with everyday groceries, many sitting right beside a Sobeys.' },
  needs: { name: 'Needs Convenience', color: '#a7820e', kind: 'convenience', region: 'Atlantic Canada',
    blurb: 'Corner stores for milk, bread and the thing you forgot, often open late.' },
}

export const BANNER_ORDER = ['sobeys', 'foodland', 'safeway', 'iga', 'freshco', 'thrifty', 'farmboy', 'longos', 'tradition', 'lawtons', 'needs']

export const PROVINCES = {
  NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick', QC: 'Quebec',
  ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia', YT: 'Yukon', NT: 'Northwest Territories', NU: 'Nunavut',
}
export const PROVINCE_ORDER = ['NS', 'NB', 'PE', 'NL', 'QC', 'ON', 'MB', 'SK', 'AB', 'BC', 'YT', 'NT', 'NU']
export const MARITIMES = ['NS', 'NB', 'PE']

/** Great-circle distance in km. */
export function km(a, b) {
  const R = 6371, r = Math.PI / 180
  const dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
