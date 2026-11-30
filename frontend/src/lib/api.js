import { getLang } from './i18n'

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

export async function api(path, { method = 'GET', body, text } = {}) {
  const opts = { method, credentials: 'include', headers: { 'X-Lang': getLang() } }
  if (text !== undefined) { opts.body = text; opts.headers['Content-Type'] = 'text/plain' }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json' }
  const res = await fetch(`/api${path}`, opts)
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (!res.ok) {
    // A signed-in session stopped working (server restarted or the demo reset): let the app recover.
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new CustomEvent('session-expired'))
    const msg = typeof data?.detail === 'string' ? data.detail : `Something went wrong (${res.status})`
    throw new ApiError(res.status, msg)
  }
  return data
}
