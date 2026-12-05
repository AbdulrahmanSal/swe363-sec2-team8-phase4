import { apiFetch } from './client.js'

export const getVendor = (id, signal) =>
  apiFetch(`/vendors/${encodeURIComponent(id)}`, { signal, authenticated: false })
