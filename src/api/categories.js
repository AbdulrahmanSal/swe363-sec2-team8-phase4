/**
 * Directory categories for the administrator (S19): one function per /api/admin/categories endpoint.
 * The public list used by the directory filter is getCategories() in src/api/public.js.
 */
import { apiFetch } from './client.js'

const path = (categoryId) => `/admin/categories/${encodeURIComponent(categoryId)}`

/** { categories: [{ id, name, vendorCount }] } sorted by name */
export const listCategories = (signal) => apiFetch('/admin/categories', { signal })
export const createCategory = (name) => apiFetch('/admin/categories', { method: 'POST', body: { name } })
export const renameCategory = (categoryId, name) => apiFetch(path(categoryId), { method: 'PATCH', body: { name } })
export const deleteCategory = (categoryId) => apiFetch(path(categoryId), { method: 'DELETE' })
