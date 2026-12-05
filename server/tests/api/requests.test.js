// /api/requests against a real (in-memory) MongoDB with the Phase 4 demo data.
// Demo requests: ORD-1001 (u1, Pending), ORD-1002 (u2, Ready for pickup), APT-1003 (u1, Accepted, tomorrow 14:00),
// LAU-1004 (u1, Cleaning), LAU-1005 (u2, Pending), ORD-1006 (u1, Completed), APT-1007 (u2, Cancelled, in 2 days 14:00).
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { Vendor, Offering, Request, Activity } from '../../src/models/index.js'
import { riyadhDate, riyadhISO } from '../../src/shared/rules.js'

let visitor, club, bites, barber, laundry, admin
const ids = {}

/** ISO start of a slot `days` from today at Riyadh time `hhmm`. */
const slotAt = (days, hhmm) => riyadhISO(riyadhDate(days), hhmm)

beforeAll(connectTestDB)
afterAll(closeTestDB)

beforeEach(async () => {
  await resetData()
  ;[visitor, club, bites, barber, laundry, admin] = await Promise.all(
    ['visitor@demo.test', 'club@demo.test', 'v1@demo.test', 'v3@demo.test', 'v4@demo.test', 'admin@demo.test'].map((e) => login(e)),
  )
  const vendor = async (email) => String((await Vendor.findOne({ email }))._id)
  const offering = async (name) => String((await Offering.findOne({ name }))._id)
  Object.assign(ids, {
    bites: await vendor('bites@demo.test'),
    coffee: await vendor('coffee@demo.test'),
    barber: await vendor('barber@demo.test'),
    laundry: await vendor('laundry@demo.test'),
    sandwich: await offering('Chicken sandwich'),
    wrap: await offering('Veggie wrap'),
    juice: await offering('Fresh orange juice'),
    cappuccino: await offering('Cappuccino'),
    haircut: await offering('Haircut'),
    washFold: await offering('Wash and fold'),
  })
})

describe('POST /api/requests/orders (VIS04)', () => {
  it('creates a Pending order with prices copied from the menu', async () => {
    const res = await api()
      .post('/api/requests/orders')
      .set(visitor.auth)
      .send({ vendorId: ids.bites, items: [{ offeringId: ids.sandwich, qty: 2, price: 0.01 }, { offeringId: ids.wrap, qty: 1 }] })
    expect(res.status).toBe(201)
    const r = res.body.request
    expect(r).toMatchObject({ code: 'ORD-1008', type: 'restaurant', status: 'Pending', total: 42, vendorId: ids.bites, visitorId: visitor.user.id })
    expect(r.items).toEqual([
      { offeringId: ids.sandwich, name: 'Chicken sandwich', price: 15, qty: 2 },
      { offeringId: ids.wrap, name: 'Veggie wrap', price: 12, qty: 1 },
    ])
    expect(r.vendor).toMatchObject({ name: 'Campus Bites' })
    expect(r.history).toEqual([expect.objectContaining({ status: 'Pending', by: 'Ahmed Al Omar' })])
    expect(r.actions.map((a) => a.action)).toEqual(['cancel'])
    expect(await Activity.exists({ text: 'Restaurant pickup ORD-1008 submitted to Campus Bites' })).toBeTruthy()
  })

  it('numbers requests across types without gaps', async () => {
    const a = await api().post('/api/requests/orders').set(visitor.auth).send({ vendorId: ids.bites, items: [{ offeringId: ids.wrap, qty: 1 }] })
    const b = await api()
      .post('/api/requests/laundry')
      .set(visitor.auth)
      .send({ vendorId: ids.laundry, serviceId: ids.washFold, pickupLocation: 'Building 22', preferredAt: slotAt(1, '12:00') })
    expect([a.body.request.code, b.body.request.code]).toEqual(['ORD-1008', 'LAU-1009'])
  })

  it.each([
    ['an unavailable item', () => ({ vendorId: ids.bites, items: [{ offeringId: ids.juice, qty: 1 }] }), /no longer available/],
    ['an item of another vendor', () => ({ vendorId: ids.bites, items: [{ offeringId: ids.cappuccino, qty: 1 }] }), /no longer on the menu/],
    ['a business that is not a restaurant', () => ({ vendorId: ids.barber, items: [{ offeringId: ids.haircut, qty: 1 }] }), /does not take pickup orders/],
  ])('refuses %s with 422', async (_, body, message) => {
    const res = await api().post('/api/requests/orders').set(visitor.auth).send(body())
    expect(res.status).toBe(422)
    expect(res.body.error.message).toMatch(message)
  })

  it('refuses orders while the business is closed', async () => {
    await Vendor.updateOne({ _id: ids.bites }, { isOpen: false })
    const res = await api().post('/api/requests/orders').set(visitor.auth).send({ vendorId: ids.bites, items: [{ offeringId: ids.wrap, qty: 1 }] })
    expect(res.status).toBe(422)
    expect(res.body.error.message).toBe('Campus Bites is closed right now, so new requests are paused.')
  })

  it('validates the cart', async () => {
    const empty = await api().post('/api/requests/orders').set(visitor.auth).send({ vendorId: ids.bites, items: [] })
    const tooMany = await api().post('/api/requests/orders').set(visitor.auth).send({ vendorId: 'v1', items: [{ offeringId: ids.wrap, qty: 21 }] })
    expect(empty.status).toBe(400)
    expect(empty.body.error.fields.items).toMatch(/cart is empty/)
    expect(tooMany.body.error.fields).toEqual({ vendorId: 'The business id is not valid.', 'items.0.qty': 'Choose a quantity from 1 to 20.' })
  })

  it('is only for visitors', async () => {
    const asVendor = await api().post('/api/requests/orders').set(bites.auth).send({ vendorId: ids.bites, items: [{ offeringId: ids.wrap, qty: 1 }] })
    const asGuest = await api().post('/api/requests/orders').send({ vendorId: ids.bites, items: [{ offeringId: ids.wrap, qty: 1 }] })
    expect(asVendor.status).toBe(403)
    expect(asGuest.status).toBe(401)
  })
})

describe('barber appointments (VIS05)', () => {
  const book = (who, slot) =>
    api().post('/api/requests/appointments').set(who.auth).send({ vendorId: ids.barber, serviceId: ids.haircut, slot })

  it('lists the slots of a day with the held ones unavailable', async () => {
    const res = await api().get('/api/requests/barber-slots').query({ vendorId: ids.barber, date: riyadhDate(1) }).set(visitor.auth)
    expect(res.status).toBe(200)
    expect(res.body.slots).toHaveLength(24) // 10:00–22:00 in 30-minute slots
    const at = (hhmm) => res.body.slots.find((s) => s.slot === slotAt(1, hhmm))
    expect(at('14:00').available).toBe(false) // APT-1003
    expect(at('15:00').available).toBe(true)
  })

  it('books a free slot and holds it', async () => {
    const res = await book(visitor, slotAt(1, '15:00'))
    expect(res.status).toBe(201)
    expect(res.body.request).toMatchObject({ code: 'APT-1008', status: 'Pending', serviceName: 'Haircut', price: 30, slot: slotAt(1, '15:00') })
    expect(res.body.request.slotHeld).toBeUndefined()
    const again = await book(club, slotAt(1, '15:00'))
    expect(again.status).toBe(409)
    expect(again.body.error.fields.slot).toMatch(/just booked/)
  })

  it('lets only one of two simultaneous bookings for the same slot succeed', async () => {
    const results = await Promise.all([book(visitor, slotAt(1, '16:00')), book(club, slotAt(1, '16:00'))])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
  })

  it('allows booking a slot whose appointment was cancelled', async () => {
    expect((await book(visitor, slotAt(2, '14:00'))).status).toBe(201) // APT-1007 is Cancelled
  })

  it('refuses slots outside opening hours, off the 30-minute grid, or in the past', async () => {
    for (const slot of [slotAt(1, '09:00'), slotAt(1, '15:10'), slotAt(-1, '15:00')]) {
      const res = await book(visitor, slot)
      expect(res.status).toBe(422)
      expect(res.body.error.fields.slot).toBeDefined()
    }
  })

  it('reschedules: frees the old slot, takes the new one, back to Pending', async () => {
    const res = await api().patch('/api/requests/APT-1003/reschedule').set(visitor.auth).send({ slot: slotAt(1, '17:00') })
    expect(res.status).toBe(200)
    expect(res.body.request).toMatchObject({ status: 'Pending', slot: slotAt(1, '17:00') })
    expect(res.body.request.history.at(-1).reason).toMatch(/^Rescheduled from /)
    expect((await book(club, slotAt(1, '14:00'))).status).toBe(201)
  })

  it('will not reschedule into a held slot or for another visitor', async () => {
    await book(club, slotAt(1, '18:00'))
    const taken = await api().patch('/api/requests/APT-1003/reschedule').set(visitor.auth).send({ slot: slotAt(1, '18:00') })
    const notMine = await api().patch('/api/requests/APT-1003/reschedule').set(club.auth).send({ slot: slotAt(1, '19:00') })
    expect(taken.status).toBe(409)
    expect(notMine.status).toBe(404)
  })
})

describe('POST /api/requests/laundry (VIS06)', () => {
  const body = () => ({ vendorId: ids.laundry, serviceId: ids.washFold, pickupLocation: '  Building 59, gate 2 ', preferredAt: slotAt(1, '12:00'), notes: 'Two bags' })

  it('creates a Pending pickup without a confirmed time', async () => {
    const res = await api().post('/api/requests/laundry').set(visitor.auth).send(body())
    expect(res.status).toBe(201)
    expect(res.body.request).toMatchObject({ type: 'laundry', status: 'Pending', pickupLocation: 'Building 59, gate 2', confirmedAt: null, notes: 'Two bags' })
  })

  it('needs a future preferred time and short notes', async () => {
    const past = await api().post('/api/requests/laundry').set(visitor.auth).send({ ...body(), preferredAt: slotAt(-1, '12:00') })
    const long = await api().post('/api/requests/laundry').set(visitor.auth).send({ ...body(), notes: 'x'.repeat(301) })
    expect(past.status).toBe(422)
    expect(long.status).toBe(400)
    expect(long.body.error.fields.notes).toBe('Keep notes under 300 characters.')
  })
})

describe('PATCH /api/requests/:id/status (VEN05 and visitor cancel)', () => {
  const act = (who, id, body) => api().patch(`/api/requests/${id}/status`).set(who.auth).send(body)

  it('moves an order along the restaurant path', async () => {
    const accepted = await act(bites, 'ORD-1001', { action: 'accept' })
    expect(accepted.status).toBe(200)
    expect(accepted.body.request.status).toBe('Preparing')
    expect(accepted.body.request.history.at(-1)).toMatchObject({ status: 'Preparing', by: 'Campus Bites Representative' })
    const ready = await act(bites, 'ORD-1001', { action: 'advance' })
    expect(ready.body.request.status).toBe('Ready for pickup')
    expect(ready.body.request.actions.map((a) => a.label)).toContain('Mark Completed')
  })

  it('lets the visitor cancel a Pending order, after which nothing can change', async () => {
    expect((await act(visitor, 'ORD-1001', { action: 'cancel' })).body.request.status).toBe('Cancelled')
    const late = await act(bites, 'ORD-1001', { action: 'accept' })
    expect(late.status).toBe(422)
    expect(late.body.error.message).toMatch(/not available/)
  })

  it('needs a reason to reject', async () => {
    const res = await act(bites, 'ORD-1001', { action: 'reject', reason: '   ' })
    expect(res.status).toBe(422)
    expect(res.body.error.fields).toEqual({ reason: 'Enter a reason.' })
    const ok = await act(bites, 'ORD-1001', { action: 'reject', reason: 'Out of bread.' })
    expect(ok.body.request.history.at(-1)).toMatchObject({ status: 'Rejected', reason: 'Out of bread.' })
  })

  it('needs a future confirmed time to accept a laundry pickup', async () => {
    const missing = await act(laundry, 'LAU-1005', { action: 'accept' })
    expect(missing.body.error.fields).toEqual({ confirmedAt: 'Choose the confirmed pickup time.' })
    const ok = await act(laundry, 'LAU-1005', { action: 'accept', confirmedAt: slotAt(1, '16:30') })
    expect(ok.body.request).toMatchObject({ status: 'Scheduled', confirmedAt: slotAt(1, '16:30') })
  })

  it('will not complete an appointment before it starts', async () => {
    const res = await act(barber, 'APT-1003', { action: 'advance' })
    expect(res.status).toBe(422)
  })

  it('frees the barber slot when an appointment is cancelled', async () => {
    await act(visitor, 'APT-1003', { action: 'cancel' })
    const slots = await api().get('/api/requests/barber-slots').query({ vendorId: ids.barber, date: riyadhDate(1) }).set(visitor.auth)
    expect(slots.body.slots.find((s) => s.slot === slotAt(1, '14:00')).available).toBe(true)
  })

  it("hides other people's requests and keeps admins read-only", async () => {
    expect((await act(barber, 'ORD-1001', { action: 'accept' })).status).toBe(404)
    expect((await act(club, 'ORD-1001', { action: 'cancel' })).status).toBe(404)
    expect((await act(admin, 'ORD-1001', { action: 'cancel' })).status).toBe(403)
  })

  it('lets only one of two simultaneous changes win', async () => {
    const results = await Promise.all([act(bites, 'ORD-1001', { action: 'accept' }), act(visitor, 'ORD-1001', { action: 'cancel' })])
    expect(results.filter((r) => r.status === 200)).toHaveLength(1)
    expect(results.find((r) => r.status !== 200).status).toBeOneOf([409, 422])
    const stored = await Request.findOne({ code: 'ORD-1001' })
    expect(stored.history).toHaveLength(2)
  })

  it('rejects unknown actions', async () => {
    const res = await act(bites, 'ORD-1001', { action: 'teleport' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields.action).toBeDefined()
  })
})

describe('GET /api/requests and /api/requests/:id (VIS07, VEN05)', () => {
  it("shows a visitor only their own requests, with the dashboard counters", async () => {
    const res = await api().get('/api/requests').set(visitor.auth)
    expect(res.status).toBe(200)
    expect(res.body.requests.map((r) => r.code).sort()).toEqual(['APT-1003', 'LAU-1004', 'ORD-1001', 'ORD-1006'])
    expect(res.body.counts).toEqual({ pending: 1, active: 2, completed: 1, closed: 0 })
    expect(res.body.requests.every((r) => r.visitorId === visitor.user.id)).toBe(true)
  })

  it("shows a vendor only their business's requests, with the visitor's name", async () => {
    const res = await api().get('/api/requests').set(bites.auth)
    expect(res.body.requests.map((r) => r.code).sort()).toEqual(['ORD-1001', 'ORD-1002'])
    expect(res.body.requests.find((r) => r.code === 'ORD-1001').visitor).toEqual({ id: visitor.user.id, name: 'Ahmed Al Omar' })
  })

  it('filters by type, group and status', async () => {
    const q = (query) => api().get('/api/requests').query(query).set(visitor.auth)
    expect((await q({ type: 'laundry' })).body.requests.map((r) => r.code)).toEqual(['LAU-1004'])
    expect((await q({ group: 'active' })).body.total).toBe(2)
    expect((await q({ status: 'Pending', group: 'completed' })).body.total).toBe(0)
    expect((await q({ group: 'nonsense' })).status).toBe(400)
  })

  it('pages through all requests for an admin', async () => {
    const res = await api().get('/api/requests').query({ limit: 2, page: 2 }).set(admin.auth)
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 7 })
    expect(res.body.requests).toHaveLength(2)
    expect(res.body.requests[0].actions).toEqual([])
  })

  it('finds a request by code (any case) or by id', async () => {
    const byCode = await api().get('/api/requests/ord-1001').set(visitor.auth)
    expect(byCode.status).toBe(200)
    const byId = await api().get(`/api/requests/${byCode.body.request.id}`).set(visitor.auth)
    expect(byId.body.request.code).toBe('ORD-1001')
    expect((await api().get('/api/requests/ORD-1001').set(club.auth)).status).toBe(404)
    expect((await api().get('/api/requests/not-an-id').set(visitor.auth)).status).toBe(400)
  })
})
