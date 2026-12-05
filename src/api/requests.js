import { apiFetch } from './client.js'

/**
 * Service requests (S06–S10, also the vendor's S15 detail). One function per endpoint of
 * server/src/routes/request.routes.js. `id` can be the MongoDB id or the code (ORD-1001).
 */
export const listRequests = (query, signal) => apiFetch('/requests', { query, signal })

export const getRequest = (id, signal) => apiFetch(`/requests/${encodeURIComponent(id)}`, { signal })

export const getBarberSlots = (vendorId, date, signal) =>
  apiFetch('/requests/barber-slots', { query: { vendorId, date }, signal })

/** items: [{ offeringId, qty }] — prices and the total are computed by the server. */
export const createOrder = ({ vendorId, items }) =>
  apiFetch('/requests/orders', { method: 'POST', body: { vendorId, items } })

export const createAppointment = ({ vendorId, serviceId, slot }) =>
  apiFetch('/requests/appointments', { method: 'POST', body: { vendorId, serviceId, slot } })

export const createLaundry = ({ vendorId, serviceId, pickupLocation, preferredAt, notes }) =>
  apiFetch('/requests/laundry', { method: 'POST', body: { vendorId, serviceId, pickupLocation, preferredAt, notes } })

/** action: cancel | accept | reject | advance | vendor-cancel */
export const changeRequestStatus = (id, { action, reason, confirmedAt }) =>
  apiFetch(`/requests/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { action, reason, confirmedAt } })

export const rescheduleAppointment = (id, slot) =>
  apiFetch(`/requests/${encodeURIComponent(id)}/reschedule`, { method: 'PATCH', body: { slot } })
