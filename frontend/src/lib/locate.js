import { t } from './i18n'

/**
 * The visitor's position as [lat, lng], or an Error whose message says what to do next.
 *
 * Browsers only start their own timeout once the permission prompt is answered, so an ignored prompt (or a
 * Mac where the browser has no Location Services access) would otherwise spin forever: a watchdog ends it.
 */
export async function getLocation({ wait = 15000 } = {}) {
  if (!window.isSecureContext || !navigator.geolocation) {
    throw new Error(t('Location is not available in this browser. Pick your town from the list instead.'))
  }
  try {
    const state = (await navigator.permissions?.query({ name: 'geolocation' }))?.state
    if (state === 'denied') throw Object.assign(new Error('denied'), { code: 1 })
  } catch (e) {
    if (e.code === 1) throw new Error(blockedMessage())
    // the Permissions API isn't everywhere (older Safari): just ask
  }
  return new Promise((resolve, reject) => {
    let done = false
    const finish = (fn, v) => { if (!done) { done = true; clearTimeout(timer); fn(v) } }
    const timer = setTimeout(() => finish(reject, new Error(t("We didn't hear back about your location. Check for a prompt near the address bar, or pick your town from the list."))), wait)
    navigator.geolocation.getCurrentPosition(
      (pos) => finish(resolve, [pos.coords.latitude, pos.coords.longitude]),
      (err) => finish(reject, new Error(
        err.code === 1 ? blockedMessage()
          : err.code === 2 ? t("Your device couldn't find your location. On a Mac, check System Settings, Privacy & Security, Location Services for your browser. Or pick your town from the list.")
            : t("We didn't hear back about your location. Check for a prompt near the address bar, or pick your town from the list."),
      )),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    )
  })
}

const blockedMessage = () => t('Location is turned off for this site. Allow it from the icon at the left of the address bar, or pick your town from the list.')
