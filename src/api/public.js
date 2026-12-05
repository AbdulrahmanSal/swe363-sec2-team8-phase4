import { apiFetch } from './client.js'

export const getVendor = (id, signal) =>
  apiFetch(`/vendors/${encodeURIComponent(id)}`, { signal, authenticated: false })

export const getCategories = (signal) =>
  apiFetch('/categories', { signal, authenticated: false })

export const getVendors = (query, signal) =>
  apiFetch('/vendors', { query, signal, authenticated: false })

export const getFeed = (kind, signal) =>
  apiFetch('/feed', { query: { kind }, signal, authenticated: false })
