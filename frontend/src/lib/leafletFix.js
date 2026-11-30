// Leaflet finishes zoom animations on a timer. If the page changes before that timer fires (easy with
// page transitions), the map has been removed and Leaflet throws reading its pane position. Ignore those
// late callbacks for maps that no longer exist.
import L from 'leaflet'

const proto = L.Map.prototype
if (!proto.__ftGuarded) {
  for (const name of ['_onZoomTransitionEnd', '_catchTransitionEnd', '_move']) {
    const orig = proto[name]
    if (typeof orig !== 'function') continue
    proto[name] = function guarded(...args) {
      if (!this._mapPane || !this._container || !this._container.isConnected) return this
      return orig.apply(this, args)
    }
  }
  proto.__ftGuarded = true
}
