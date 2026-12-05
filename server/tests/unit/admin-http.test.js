/** HTTP contract tests: real JWT/roles/validation/controllers, mocked DB reads and services.
 * These do not replace tests/api/admin.test.js (real MongoDB persistence tests).
 */
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { api } from '../helpers/api.js'
import { User, Vendor, defaultHours } from '../../src/models/index.js'
import { signToken } from '../../src/utils/token.js'
import { AppError } from '../../src/utils/AppError.js'
import * as service from '../../src/services/admin.service.js'

vi.mock('../../src/services/admin.service.js', () => Object.fromEntries(['dashboard', 'activity', 'vendors', 'createVendor', 'editVendor', 'changeVendorStatus', 'content', 'saveContent', 'removeContent', 'visitors', 'setClub', 'events', 'editEvent', 'reviewEvent', 'offers', 'removeOffer'].map(key => [key, vi.fn()])))
const id = '123456789012345678901234'
const future = '2030-12-01T10:00:00.000Z'
const vendorBody = { name: 'Shop', representative: 'Rep', loginEmail: 'new@demo.test', password: 'Example123', type: 'store', categoryId: id, location: 'Unit 1', weeklyHours: defaultHours() }
const cases = [
  ['get', '/dashboard', undefined, 'dashboard', { vendorCounts: {} }],
  ['get', '/activity?limit=10', undefined, 'activity', []],
  ['get', '/vendors?search=Shop', undefined, 'vendors', { vendors: [], categories: [] }],
  ['post', '/vendors', vendorBody, 'createVendor', { vendor: { id }, representative: { id } }],
  ['patch', `/vendors/${id}`, { name: 'Edited' }, 'editVendor', { id }],
  ['patch', `/vendors/${id}/status`, { action: 'approve' }, 'changeVendorStatus', { id }],
  ...['announcements', 'matches'].flatMap(kind => [
    ['get', `/${kind}`, undefined, 'content', []],
    ['post', `/${kind}`, kind === 'announcements' ? { title: 'Notice', message: 'News', publishAt: future } : { teamA: 'A', teamB: 'B', location: 'Hall', publishAt: future, matchAt: future }, 'saveContent', { id }],
    ['patch', `/${kind}/${id}`, kind === 'announcements' ? { title: 'Edited' } : { location: 'Edited' }, 'saveContent', { id }],
    ['delete', `/${kind}/${id}`, undefined, 'removeContent', { id, removed: true }],
  ]),
  ['get', '/visitors?search=rep', undefined, 'visitors', []],
  ['put', `/users/${id}/club`, { club: 'Design Club' }, 'setClub', { id, club: 'Design Club' }],
  ['delete', `/users/${id}/club`, undefined, 'setClub', { id, club: '' }],
  ['get', '/events?status=pending', undefined, 'events', []],
  ['patch', `/events/${id}`, { title: 'Edited' }, 'editEvent', { id }],
  ['patch', `/events/${id}/review`, { decision: 'reject', reason: 'Missing details' }, 'reviewEvent', { id }],
  ['get', '/offers?state=removed', undefined, 'offers', []],
  ['patch', `/offers/${id}/remove`, { reason: 'Incomplete' }, 'removeOffer', { id }],
]
function auth(role = 'admin') { return { Authorization: `Bearer ${signToken({ _id: id, role })}` } }
beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(User, 'findById').mockResolvedValue({ _id: id, id, role: 'admin', name: 'Test Admin' })
  vi.spyOn(Vendor, 'findById').mockResolvedValue({ id, accountStatus: 'active' })
})
afterEach(() => vi.restoreAllMocks())
describe('22 admin route contracts', () => {
  it.each(cases)('%s %s maps to the service and returns JSON', async (method, path, body, fn, result) => {
    service[fn].mockResolvedValue(result)
    const res = await api()[method](`/api/admin${path}`).set(auth()).send(body)
    expect(res.status).toBe(method === 'post' ? 201 : 200)
    expect(res.type).toContain('json')
    expect(service[fn]).toHaveBeenCalledTimes(1)
  })
  it.each(cases)('%s %s refuses guests and wrong roles before its service', async (method, path, body, fn) => {
    expect((await api()[method](`/api/admin${path}`).send(body)).status).toBe(401)
    for (const role of ['visitor', 'vendor']) {
      User.findById.mockResolvedValue({ _id: id, id, role, vendorId: id })
      expect((await api()[method](`/api/admin${path}`).set(auth(role)).send(body)).status).toBe(403)
    }
    expect(service[fn]).not.toHaveBeenCalled()
  })
  it('rejects malformed ids, invalid queries, forbidden fields and blank reasons with field errors', async () => {
    for (const [method, path, body, field] of [
      ['patch', '/vendors/bad', { name: 'Test' }, 'id'], ['get', '/activity?limit=101', undefined, 'limit'],
      ['post', '/vendors', { ...vendorBody, weeklyHours: [] }, 'weeklyHours'], ['patch', `/vendors/${id}`, { loginEmail: 'other@demo.test' }, 'form'],
      ['patch', `/offers/${id}/remove`, { reason: '' }, 'reason'], ['patch', `/events/${id}/review`, { decision: 'reject', reason: '' }, 'reason'],
    ]) {
      const res = await api()[method](`/api/admin${path}`).set(auth()).send(body)
      expect(res.status).toBe(400)
      expect(res.body.error.fields[field]).toBeTruthy()
    }
  })
  it.each([[404, 'notFound'], [409, 'conflict'], [422, 'unprocessable']])('preserves service HTTP errors (%s)', async (status, kind) => {
    service.editVendor.mockRejectedValue(AppError[kind]('Expected failure'))
    const res = await api().patch(`/api/admin/vendors/${id}`).set(auth()).send({ name: 'Test' })
    expect(res.status).toBe(status)
    expect(res.body.error.message).toBe('Expected failure')
  })
})
