import { apiFetch } from './client.js'

export const login = ({ email, password }) =>
  apiFetch('/auth/login', { method: 'POST', body: { email, password }, authenticated: false })

export const register = ({ name, email, password, confirm }) =>
  apiFetch('/auth/register', { method: 'POST', body: { name, email, password, confirm }, authenticated: false })

export const me = (signal) => apiFetch('/auth/me', { signal })

export const updateName = (name) => apiFetch('/auth/me', { method: 'PATCH', body: { name } })

export const changePassword = ({ current, password, confirm }) =>
  apiFetch('/auth/me/password', { method: 'PATCH', body: { current, password, confirm } })
