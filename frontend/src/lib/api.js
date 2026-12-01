import { getLang, t } from './i18n'

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

export async function api(path, { method = 'GET', body, text } = {}) {
  const opts = { method, credentials: 'include', headers: { 'X-Lang': getLang() } }
  if (text !== undefined) { opts.body = text; opts.headers['Content-Type'] = 'text/plain' }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json' }
  let res
  try { res = await fetch(`/api${path}`, opts) }
  catch { throw new ApiError(0, t("We couldn't reach the server just now. It may be restarting; try again in a few seconds.")) }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json().catch(() => null) : null
  if (!res.ok) {
    // A signed-in session stopped working (server restarted or the demo reset): let the app recover.
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new CustomEvent('session-expired'))
    // a gateway or server error has no useful detail for a shopper: say it plainly
    const msg = typeof data?.detail === 'string' ? data.detail
      : res.status >= 500 ? t("We couldn't reach the server just now. It may be restarting; try again in a few seconds.")
      : t('Something went wrong. Try again.')
    throw new ApiError(res.status, msg)
  }
  return data
}
