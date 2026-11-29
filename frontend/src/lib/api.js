export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

export async function api(path, { method = 'GET', body, text } = {}) {
  const opts = { method, credentials: 'include', headers: {} }
  if (text !== undefined) { opts.body = text; opts.headers['Content-Type'] = 'text/plain' }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json' }
  const res = await fetch(`/api${path}`, opts)
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (!res.ok) {
    const msg = typeof data?.detail === 'string' ? data.detail : `Something went wrong (${res.status})`
    throw new ApiError(res.status, msg)
  }
  return data
}
