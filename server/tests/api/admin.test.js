/** Real MongoDB integration tests. Uses only the isolated test DB helper. */
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { Activity, Category, Event, Offer, Request, User, Vendor, defaultHours } from '../../src/models/index.js'

beforeAll(connectTestDB)
afterAll(closeTestDB)
beforeEach(resetData)
const id404 = '123456789012345678901234'
const nextDay = () => new Date(Date.now() + 86400000).toISOString()
async function vendorBody() {
  return { representative: 'New Rep', loginEmail: 'new-rep@demo.test', password: 'Example123', name: 'New shop', type: 'store', categoryId: String((await Category.findOne())._id), location: 'Unit 9', weeklyHours: defaultHours() }
}

describe('admin dashboard and access', () => {
  it('requires login and the admin role on every route', async () => {
    const routes = [['get', '/dashboard'], ['get', '/activity'], ['get', '/vendors'], ['post', '/vendors'], ['patch', `/vendors/${id404}`], ['patch', `/vendors/${id404}/status`], ...['announcements', 'matches'].flatMap(k => [['get', `/${k}`], ['post', `/${k}`], ['patch', `/${k}/${id404}`], ['delete', `/${k}/${id404}`]]), ['get', '/visitors'], ['put', `/users/${id404}/club`], ['delete', `/users/${id404}/club`], ['get', '/events'], ['patch', `/events/${id404}`], ['patch', `/events/${id404}/review`], ['get', '/offers'], ['patch', `/offers/${id404}/remove`]]
    const visitor = await login('visitor@demo.test'), vendor = await login('v1@demo.test')
    for (const [method, path] of routes) {
      expect((await api()[method](`/api/admin${path}`).send({})).status).toBe(401)
      for (const session of [visitor, vendor]) expect((await api()[method](`/api/admin${path}`).set(session.auth).send({})).status).toBe(403)
    }
  })
  it('returns accurate aggregates and bounded newest activity', async () => {
    const { auth } = await login('admin@demo.test')
    const res = await api().get('/api/admin/dashboard').set(auth)
    expect(res.status).toBe(200)
    expect(Object.values(res.body.vendorCounts).reduce((a, b) => a + b, 0)).toBe(await Vendor.countDocuments())
    expect(res.body.requests.total).toBe(await Request.countDocuments())
    expect(res.body.pendingEvents).toBe(await Event.countDocuments({ status: 'pending' }))
    expect(res.body.activity.length).toBeLessThanOrEqual(10)
    expect((await api().get('/api/admin/activity?limit=1').set(auth)).body.activity).toHaveLength(1)
    for (const limit of [0, 101, 'bad']) expect((await api().get(`/api/admin/activity?limit=${limit}`).set(auth)).status).toBe(400)
  })
})

describe('admin vendor accounts', () => {
  it('lists searchable businesses with safe representative summaries', async () => {
    const { auth } = await login('admin@demo.test')
    const res = await api().get('/api/admin/vendors?search=Campus&status=active').set(auth)
    expect(res.status).toBe(200)
    expect(res.body.vendors.length).toBeGreaterThan(0)
    for (const v of res.body.vendors) { expect(v.categoryName).toBeTruthy(); expect(v.representative.email).toBeTruthy(); expect(JSON.stringify(v)).not.toContain('password') }
    expect((await api().get('/api/admin/vendors?search=%5B').set(auth)).status).toBe(200)
    expect((await api().get('/api/admin/vendors?status=bad').set(auth)).status).toBe(400)
  })
  it('creates a pending linked account with a hashed password and audit entry', async () => {
    const { auth } = await login('admin@demo.test'), body = await vendorBody()
    const res = await api().post('/api/admin/vendors').set(auth).send(body)
    expect(res.status).toBe(201)
    expect(res.body.vendor).toMatchObject({ accountStatus: 'pending', isOpen: false })
    expect(res.body.representative.vendorId).toBe(res.body.vendor.id)
    expect(res.body.representative).not.toHaveProperty('passwordHash')
    const user = await User.findById(res.body.representative.id).select('+passwordHash')
    expect(await user.checkPassword(body.password)).toBe(true)
    expect(await Activity.exists({ actor: 'Mall Administrator', text: /New shop/ })).toBeTruthy()
    expect((await api().post('/api/auth/login').send({ email: body.loginEmail, password: body.password })).status).toBe(403)
  })
  it('rejects duplicate/invalid/mass-assignment inputs without orphan businesses', async () => {
    const { auth } = await login('admin@demo.test'), body = await vendorBody(), before = await Vendor.countDocuments()
    expect((await api().post('/api/admin/vendors').set(auth).send({ ...body, loginEmail: 'admin@demo.test' })).status).toBe(409)
    expect((await api().post('/api/admin/vendors').set(auth).send({ ...body, categoryId: id404 })).status).toBe(400)
    expect((await api().post('/api/admin/vendors').set(auth).send({ ...body, accountStatus: 'active' })).status).toBe(400)
    expect(await Vendor.countDocuments()).toBe(before)
  })
  it('rolls back exactly the new vendor if linked user creation fails', async () => {
    const { auth } = await login('admin@demo.test'), body = await vendorBody(), before = await Vendor.countDocuments()
    const spy = vi.spyOn(User, 'create').mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: 11000 }))
    try { expect((await api().post('/api/admin/vendors').set(auth).send(body)).status).toBe(409) } finally { spy.mockRestore() }
    expect(await Vendor.countDocuments()).toBe(before)
    expect(await Vendor.exists({ name: body.name })).toBeNull()
  })
  it('edits business fields but not representative login/role', async () => {
    const { auth } = await login('admin@demo.test'), v = await Vendor.findOne({ accountStatus: 'active' })
    const path = `/api/admin/vendors/${v.id}`
    expect((await api().patch(path).set(auth).send({ location: 'Unit 99', representative: 'Updated Rep' })).status).toBe(200)
    expect((await User.findOne({ vendorId: v._id })).name).toBe('Updated Rep')
    expect((await api().patch(path).set(auth).send({ loginEmail: 'other@demo.test' })).status).toBe(400)
    expect((await api().patch(`/api/admin/vendors/${id404}`).set(auth).send({ name: 'Missing' })).status).toBe(404)
    expect((await api().patch('/api/admin/vendors/not-an-id').set(auth).send({ name: 'Missing' })).status).toBe(400)
  })
  it('enforces transitions, invalidates suspended sessions and preserves request history', async () => {
    const { auth } = await login('admin@demo.test'), vendorSession = await login('v1@demo.test')
    const id = vendorSession.user.vendorId, path = `/api/admin/vendors/${id}/status`, count = await Request.countDocuments({ vendorId: id })
    expect((await api().patch(path).set(auth).send({ action: 'approve' })).status).toBe(422)
    expect((await api().patch(path).set(auth).send({ action: 'suspend' })).body.vendor.accountStatus).toBe('suspended')
    expect((await api().get('/api/requests').set(vendorSession.auth)).status).toBe(403)
    expect((await api().patch(path).set(auth).send({ action: 'reactivate' })).status).toBe(200)
    expect((await api().patch(path).set(auth).send({ action: 'archive' })).status).toBe(200)
    expect((await api().patch(path).set(auth).send({ action: 'reactivate' })).status).toBe(422)
    expect(await Request.countDocuments({ vendorId: id })).toBe(count)
    const created = await api().post('/api/admin/vendors').set(auth).send(await vendorBody())
    expect((await api().patch(`/api/admin/vendors/${created.body.vendor.id}/status`).set(auth).send({ action: 'approve' })).body.vendor.accountStatus).toBe('active')
  })
})

describe('admin content, club permissions, events and moderation', () => {
  it('creates, patches and soft-removes scheduled announcements', async () => {
    const { auth } = await login('admin@demo.test')
    const created = await api().post('/api/admin/announcements').set(auth).send({ title: 'Notice', message: 'Important news', publishAt: nextDay() })
    expect(created.status).toBe(201); expect(created.body.announcement.state).toBe('Scheduled')
    const path = `/api/admin/announcements/${created.body.announcement.id}`
    expect((await api().patch(path).set(auth).send({ publishAt: new Date(0).toISOString() })).body.announcement.state).toBe('Published')
    expect((await api().get('/api/admin/announcements').set(auth)).body.announcements.length).toBeGreaterThan(0)
    expect((await api().delete(path).set(auth)).body.announcement.removed).toBe(true)
    expect((await api().patch(path).set(auth).send({ title: 'Cannot restore' })).status).toBe(422)
    expect((await api().delete(`/api/admin/announcements/${id404}`).set(auth)).status).toBe(404)
  })
  it('validates full and partial match dates and soft removes matches', async () => {
    const { auth } = await login('admin@demo.test')
    const body = { teamA: 'A', teamB: 'B', location: 'Atrium', publishAt: new Date(0).toISOString(), matchAt: nextDay() }
    expect((await api().post('/api/admin/matches').set(auth).send({ ...body, publishAt: new Date(Date.now() + 172800000).toISOString() })).status).toBe(400)
    const created = await api().post('/api/admin/matches').set(auth).send(body), path = `/api/admin/matches/${created.body.match.id}`
    expect(created.status).toBe(201)
    expect((await api().patch(path).set(auth).send({ publishAt: new Date(Date.now() + 172800000).toISOString() })).status).toBe(400)
    expect((await api().patch(path).set(auth).send({ location: 'Food court' })).status).toBe(200)
    expect((await api().get('/api/admin/matches').set(auth)).status).toBe(200)
    expect((await api().delete(path).set(auth)).body.match.removed).toBe(true)
  })
  it('grants/revokes only visitor permissions without changing event snapshots', async () => {
    const { auth } = await login('admin@demo.test'), visitor = await User.findOne({ role: 'visitor', club: { $ne: '' } }), before = JSON.stringify(await Event.find())
    const list = await api().get('/api/admin/visitors?search=demo.test').set(auth)
    expect(list.body.visitors.every(v => v.role === 'visitor' && !('passwordHash' in v))).toBe(true)
    const path = `/api/admin/users/${visitor.id}/club`
    expect((await api().put(path).set(auth).send({ club: 'Design Club' })).body.user.club).toBe('Design Club')
    expect((await api().delete(path).set(auth)).body.user.club).toBe('')
    expect(JSON.stringify(await Event.find())).toBe(before)
    const vendor = await User.findOne({ role: 'vendor' })
    expect((await api().put(`/api/admin/users/${vendor.id}/club`).set(auth).send({ club: 'X' })).status).toBe(422)
    expect((await api().put(path).set(auth).send({ club: ' ' })).status).toBe(400)
    expect((await api().delete(`/api/admin/users/${id404}/club`).set(auth)).status).toBe(404)
  })
  it('edits pending events and approves only future, pending events', async () => {
    const { auth } = await login('admin@demo.test'), event = await Event.findOne({ status: 'pending' }), path = `/api/admin/events/${event.id}`
    expect((await api().get('/api/admin/events?status=pending').set(auth)).body.events.every(e => e.status === 'pending')).toBe(true)
    expect((await api().patch(path).set(auth).send({ title: 'Revised' })).body.event.status).toBe('pending')
    expect((await api().patch(path).set(auth).send({ endAt: new Date(0).toISOString() })).status).toBe(400)
    expect((await api().patch(`${path}/review`).set(auth).send({ decision: 'approve' })).body.event.status).toBe('approved')
    expect((await api().patch(path).set(auth).send({ title: 'No longer editable' })).status).toBe(422)
    expect((await api().patch(`${path}/review`).set(auth).send({ decision: 'reject', reason: 'No' })).status).toBe(422)
  })
  it('rejects with reasons and blocks already-started approvals', async () => {
    const { auth } = await login('admin@demo.test'), event = await Event.findOne({ status: 'pending' }), path = `/api/admin/events/${event.id}/review`
    await Event.updateOne({ _id: event.id }, { startAt: new Date(Date.now() - 1000) })
    expect((await api().patch(path).set(auth).send({ decision: 'approve' })).status).toBe(422)
    expect((await api().patch(path).set(auth).send({ decision: 'reject', reason: ' ' })).status).toBe(400)
    expect((await api().patch(path).set(auth).send({ decision: 'reject', reason: 'Not mall related.' })).body.event.rejectReason).toBe('Not mall related.')
    expect((await api().patch(`/api/admin/events/${id404}/review`).set(auth).send({ decision: 'approve' })).status).toBe(404)
  })
  it('lists computed offer states and preserves the removal reason', async () => {
    const { auth } = await login('admin@demo.test'), offer = await Offer.findOne({ removed: false })
    const list = await api().get(`/api/admin/offers?vendorId=${offer.vendorId}`).set(auth)
    expect(list.body.offers.every(o => o.vendorId === String(offer.vendorId) && o.vendorName && o.state)).toBe(true)
    const path = `/api/admin/offers/${offer.id}/remove`
    expect((await api().patch(path).set(auth).send({ reason: '' })).status).toBe(400)
    expect((await api().patch(path).set(auth).send({ reason: 'Incomplete details' })).body.offer.removedReason).toBe('Incomplete details')
    expect((await Offer.findById(offer.id)).title).toBe(offer.title)
    expect((await api().get('/api/admin/offers?state=removed').set(auth)).body.offers.some(o => o.id === offer.id)).toBe(true)
    expect((await api().patch(path).set(auth).send({ reason: 'Overwrite' })).status).toBe(422)
    expect((await api().patch(`/api/admin/offers/${id404}/remove`).set(auth).send({ reason: 'X' })).status).toBe(404)
  })
})
