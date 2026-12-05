/**
 * Vendor workspace API (S12–S16): one function per /api/vendor endpoint.
 * Every call uses the signed-in vendor's token (added by apiFetch) and works on their own business.
 * Errors are thrown as ApiError { status, code, message, fields } — see src/api/client.js.
 */
import { apiFetch } from './client.js'

const id = (value) => encodeURIComponent(value)

// S13 business profile and S12 open/closed switch
export const getProfile = (signal) => apiFetch('/vendor/profile', { signal })
export const updateProfile = (changes) => apiFetch('/vendor/profile', { method: 'PATCH', body: changes })
export const setOpen = (isOpen) => apiFetch('/vendor/status', { method: 'PATCH', body: { isOpen } })

// S12 dashboard: { vendor, counts, recent }
export const getDashboard = (signal) => apiFetch('/vendor/dashboard', { signal })

// S15 customer requests: the requests API returns only this business's requests for a vendor.
// query: { type, status, group, page, limit } → { requests, page, limit, total, counts }
export const listBusinessRequests = (query, signal) => apiFetch('/requests', { query, signal })

// S14 offerings
export const getOfferings = (signal) => apiFetch('/vendor/offerings', { signal })
export const createOffering = (offering) => apiFetch('/vendor/offerings', { method: 'POST', body: offering })
export const updateOffering = (offeringId, changes) => apiFetch(`/vendor/offerings/${id(offeringId)}`, { method: 'PATCH', body: changes })
export const removeOffering = (offeringId) => apiFetch(`/vendor/offerings/${id(offeringId)}`, { method: 'DELETE' })

// S16 offers (each with state: scheduled, active, expired or removed)
export const getOffers = (signal) => apiFetch('/vendor/offers', { signal })
export const createOffer = (offer) => apiFetch('/vendor/offers', { method: 'POST', body: offer })
export const updateOffer = (offerId, changes) => apiFetch(`/vendor/offers/${id(offerId)}`, { method: 'PATCH', body: changes })
export const removeOffer = (offerId) => apiFetch(`/vendor/offers/${id(offerId)}`, { method: 'DELETE' })
