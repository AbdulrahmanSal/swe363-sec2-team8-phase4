const baseUrl = (import.meta.env.VITE_API_URL?.trim() || 'http://localhost:5000/api').replace(/\/+$/, '')
const tokenKey = 'mallhub-token'
const expiryEvent = 'mallhub:session-expired'
let inMemoryToken = null

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export function getToken() {
  try {
    return localStorage.getItem(tokenKey)
  } catch {
    return inMemoryToken
  }
}

export function setToken(token) {
  inMemoryToken = token
  try {
    if (token) localStorage.setItem(tokenKey, token)
    else localStorage.removeItem(tokenKey)
  } catch {
    // The current tab can still use the session if the browser blocks storage.
  }
}

export function onSessionExpired(listener) {
  window.addEventListener(expiryEvent, listener)
  return () => window.removeEventListener(expiryEvent, listener)
}

export async function apiFetch(path, { method = 'GET', body, query, signal, authenticated = true } = {}) {
  const url = new URL(`${baseUrl}/${path.replace(/^\/+/, '')}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value != null && value !== '') url.searchParams.set(key, value)
  }

  const token = authenticated ? getToken() : null
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(url.href, { method, headers, body: JSON.stringify(body), signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the mall server. Try again.')
  }

  if (response.status === 401 && token && token === getToken()) {
    setToken(null)
    window.dispatchEvent(new Event(expiryEvent))
  }
  if (response.status === 204) return undefined

  const payload = await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = payload?.error
    throw new ApiError(response.status, error?.code ?? 'HTTP_ERROR', error?.message ?? 'The mall server could not complete this request.', error?.fields)
  }
  if (payload === undefined) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'The mall server returned an unreadable response.')
  }
  return payload
}
