/**
 * Ibrahim's 22 admin endpoint functions. Same token/base-URL/error contract as
 * Mohammed's planned apiFetch. The small private transport keeps this branch
 * buildable before his client.js lands; it never falls back to mock records.
 */
const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
async function request(path, { method = 'GET', body, query, signal } = {}) {
  const params = new URLSearchParams(Object.entries(query ?? {}).filter(([, v]) => v !== undefined && v !== ''))
  let token
  try { token = localStorage.getItem('mallhub-token') } catch { /* API will return 401. */ }
  let response
  try {
    response = await fetch(`${baseUrl}/admin${path}${params.size ? `?${params}` : ''}`, {
      method, signal, headers: { Accept: 'application/json', ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach the API. Check that the backend is running and VITE_API_URL is correct.')
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) { try { localStorage.removeItem('mallhub-token') } catch { /* No token storage. */ } }
    throw Object.assign(new Error(payload.error?.message || `Request failed (${response.status}).`), { name: 'ApiError', status: response.status, code: payload.error?.code, fields: payload.error?.fields ?? {} })
  }
  return payload
}
const get = (path, query, signal) => request(path, { query, signal })
const send = (path, method, body) => request(path, { method, body })
const idPath = id => encodeURIComponent(id)
export const getDashboard = signal => get('/dashboard', undefined, signal)
export const getActivity = query => get('/activity', query)
export const getVendors = (query, signal) => get('/vendors', query, signal)
export const createVendor = body => send('/vendors', 'POST', body)
export const updateVendor = (id, body) => send(`/vendors/${idPath(id)}`, 'PATCH', body)
export const changeVendorStatus = (id, action) => send(`/vendors/${idPath(id)}/status`, 'PATCH', { action })
export const getAnnouncements = signal => get('/announcements', undefined, signal)
export const createAnnouncement = body => send('/announcements', 'POST', body)
export const updateAnnouncement = (id, body) => send(`/announcements/${idPath(id)}`, 'PATCH', body)
export const removeAnnouncement = id => send(`/announcements/${idPath(id)}`, 'DELETE')
export const getMatches = signal => get('/matches', undefined, signal)
export const createMatch = body => send('/matches', 'POST', body)
export const updateMatch = (id, body) => send(`/matches/${idPath(id)}`, 'PATCH', body)
export const removeMatch = id => send(`/matches/${idPath(id)}`, 'DELETE')
export const getVisitors = (query, signal) => get('/visitors', query, signal)
export const grantClub = (id, club) => send(`/users/${idPath(id)}/club`, 'PUT', { club })
export const revokeClub = id => send(`/users/${idPath(id)}/club`, 'DELETE')
export const getEvents = (query, signal) => get('/events', query, signal)
export const updateEvent = (id, body) => send(`/events/${idPath(id)}`, 'PATCH', body)
export const reviewEvent = (id, decision, reason = '') => send(`/events/${idPath(id)}/review`, 'PATCH', { decision, reason })
export const getOffers = (query, signal) => get('/offers', query, signal)
export const removeOffer = (id, reason) => send(`/offers/${idPath(id)}/remove`, 'PATCH', { reason })
