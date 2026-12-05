import { afterEach, describe, expect, it, vi } from 'vitest'
import * as api from '../src/api/admin.js'
afterEach(() => vi.unstubAllGlobals())
const respond = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
describe('admin HTTP client', () => {
  it('uses the shared token convention, encodes filters, and sends only explicit JSON', async () => {
    localStorage.setItem('mallhub-token', 'test-only-token')
    const fetch = vi.fn().mockResolvedValue(respond(200, { vendors: [] }))
    vi.stubGlobal('fetch', fetch)
    await api.getVendors({ search: 'A & B', status: 'active' })
    const [url, options] = fetch.mock.calls[0]
    expect(url).toContain('/api/admin/vendors?search=A+%26+B&status=active')
    expect(options.headers.Authorization).toBe('Bearer test-only-token')
    expect(options.body).toBeUndefined()
    fetch.mockResolvedValueOnce(respond(200, { vendor: {} }))
    await api.changeVendorStatus('abc', 'suspend')
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ action: 'suspend' })
  })
  it('clears invalid tokens and preserves status, error code and field messages', async () => {
    localStorage.setItem('mallhub-token', 'expired-test-token')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in again', fields: { form: 'Expired' } } })))
    await expect(api.getDashboard()).rejects.toMatchObject({ name: 'ApiError', status: 401, code: 'UNAUTHORIZED', message: 'Sign in again', fields: { form: 'Expired' } })
    expect(localStorage.getItem('mallhub-token')).toBeNull()
  })
  it('reports network failure without returning mock records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await expect(api.getEvents()).rejects.toMatchObject({ name: 'ApiError', code: 'NETWORK_ERROR' })
  })
})
