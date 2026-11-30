import { useEffect, useState } from 'react'
import { CityArt } from './illustrations'

let photosPromise = null
/** Town photos from Wikipedia/Wikimedia Commons (frontend/public/data/city-photos.json), keyed "City|PR". */
export function useCityPhotos() {
  const [photos, setPhotos] = useState(null)
  useEffect(() => {
    photosPromise ??= fetch('/data/city-photos.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    let live = true
    photosPromise.then((d) => { if (live) setPhotos(d) })
    return () => { live = false }
  }, [])
  return photos
}

/** A town's photo, fading in when loaded; falls back to the drawn postcard. */
export default function CityPhoto({ city, prov, photos, className = '', imgClassName = '' }) {
  const p = photos?.[`${city}|${prov}`]
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!p || failed) return <CityArt k={city} className={`${className} ${imgClassName}`} />
  return (
    <div className={`relative bg-surface-2 ${className}`}>
      <img src={p.url} alt={city} loading="lazy" decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
        title={`${city}: photo by ${p.artist} (${p.license}), via Wikimedia Commons`}
        className={`img-fade absolute inset-0 size-full object-cover ${loaded ? 'loaded' : ''} ${imgClassName}`} />
    </div>
  )
}
