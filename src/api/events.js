import { apiFetch } from './client.js'

/** Club event submissions (S11). One function per endpoint of server/src/routes/event.routes.js. */
export const listMyEvents = (signal) => apiFetch('/events/mine', { signal })

export const submitEvent = ({ title, description, location, startAt, endAt }) =>
  apiFetch('/events', { method: 'POST', body: { title, description, location, startAt, endAt } })

export const updateEvent = (id, changes) =>
  apiFetch(`/events/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes })

export const withdrawEvent = (id) => apiFetch(`/events/${encodeURIComponent(id)}`, { method: 'DELETE' })
