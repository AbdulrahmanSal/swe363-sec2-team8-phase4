// /api/vendor against a real (in-memory) MongoDB with the Phase 4 demo data.
// Demo businesses: v1 Campus Bites (restaurant, requests ORD-1001 Pending + ORD-1002 Ready for pickup,
// offer "Sandwich and drink offer" active), v2 Palm Coffee (offer "Coffee morning" scheduled),
// v3 Campus Barber (offer "Grooming promotion" removed by the admin), v4 Fresh Laundry (offer
// "Last week laundry offer" expired; "Dry cleaning" has no price).
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { Activity, Offer, Offering, Request, Vendor } from '../../src/models/index.js'
import { DAYS, riyadhDate, riyadhISO } from '../../src/shared/rules.js'

let bites, barber, laundry, visitor, admin

/** ISO time `days` from today at Riyadh time `hhmm`. */
const at = (days, hhmm) => riyadhISO(riyadhDate(days), hhmm)
const idOf = async (Model, filter) => String((await Model.findOne(filter))._id)
const logged = (text) => Activity.exists({ text })

beforeAll(connectTestDB)
afterAll(closeTestDB)

beforeEach(async () => {
  await resetData()
  ;[bites, barber, laundry, visitor, admin] = await Promise.all(
    ['v1@demo.test', 'v3@demo.test', 'v4@demo.test', 'visitor@demo.test', 'admin@demo.test'].map((e) => login(e)),
  )
})

describe('access', () => {
  it('needs a vendor account', async () => {
    expect((await api().get('/api/vendor/profile')).status).toBe(401)
    expect((await api().get('/api/vendor/profile').set(visitor.auth)).status).toBe(403)
    expect((await api().get('/api/vendor/offerings').set(admin.auth)).status).toBe(403)
  })

  it('locks the representative out as soon as the business is suspended', async () => {
    await Vendor.updateOne({ name: 'Campus Bites' }, { accountStatus: 'suspended' })
    const res = await api().get('/api/vendor/profile').set(bites.auth)
    expect(res.status).toBe(403)
    expect(res.body.error.message).toMatch(/not active/)
  })
})

describe('GET/PATCH /api/vendor/profile', () => {
  it('returns my own business with its category name', async () => {
    const res = await api().get('/api/vendor/profile').set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.vendor).toMatchObject({ name: 'Campus Bites', type: 'restaurant', categoryName: 'Restaurants', isOpen: true })
    expect(res.body.vendor.weeklyHours).toHaveLength(7)
  })

  it('saves the profile fields and logs the change', async () => {
    const res = await api()
      .patch('/api/vendor/profile')
      .set(bites.auth)
      .send({ name: ' Campus Bites Express ', location: 'Ground floor, Shop 14', phone: '050 000 0099', email: 'Express@Demo.test' })
    expect(res.status).toBe(200)
    expect(res.body.vendor).toMatchObject({
      name: 'Campus Bites Express',
      location: 'Ground floor, Shop 14',
      phone: '0500000099',
      email: 'express@demo.test',
      categoryName: 'Restaurants',
    })
    expect(await logged('Business profile updated: Campus Bites Express')).toBeTruthy()
  })

  it('saves weekly hours, including closed days', async () => {
    const weeklyHours = DAYS.map((day) => ({ day, open: '09:00', close: '17:00', closed: day === 'Friday' }))
    const res = await api().patch('/api/vendor/profile').set(bites.auth).send({ weeklyHours })
    expect(res.status).toBe(200)
    expect(res.body.vendor.weeklyHours[5]).toEqual({ day: 'Friday', open: '09:00', close: '17:00', closed: true })
  })

  it('refuses category and account status changes', async () => {
    const res = await api()
      .patch('/api/vendor/profile')
      .set(bites.auth)
      .send({ name: 'Other', categoryId: '000000000000000000000001', accountStatus: 'active' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      categoryId: 'Only an administrator can change the business category.',
      accountStatus: 'Only an administrator can change the account status.',
    })
    expect((await Vendor.findOne({ email: 'bites@demo.test' })).name).toBe('Campus Bites')
  })

  it('returns the S13 field messages', async () => {
    const res = await api()
      .patch('/api/vendor/profile')
      .set(bites.auth)
      .send({ name: ' ', description: '', email: 'not-an-email', phone: '12345' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      name: 'Business name is required.',
      description: 'Description is required.',
      email: 'Enter a valid contact email.',
      phone: 'Enter a valid phone number, for example 0500000012.',
    })
  })

  it('checks the hours of each day under hours-<index>', async () => {
    const weeklyHours = DAYS.map((day) => ({ day, open: '10:00', close: '22:00', closed: false }))
    weeklyHours[1].close = '09:00'
    const res = await api().patch('/api/vendor/profile').set(bites.auth).send({ weeklyHours })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ 'hours-1': 'Monday: closing time must be after opening time.' })

    const swapped = DAYS.map((day) => ({ day, open: '10:00', close: '22:00', closed: false })).reverse()
    expect((await api().patch('/api/vendor/profile').set(bites.auth).send({ weeklyHours: swapped })).body.error.fields['hours-0']).toBe(
      'Row 1 must be Sunday (Sunday first).',
    )
    const short = await api().patch('/api/vendor/profile').set(bites.auth).send({ weeklyHours: weeklyHours.slice(0, 6) })
    expect(short.body.error.fields.weeklyHours).toBe('Send the opening hours for all 7 days, starting with Sunday.')
  })

  it('needs at least one field', async () => {
    const res = await api().patch('/api/vendor/profile').set(bites.auth).send({})
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ form: 'Change at least one field.' })
  })
})

describe('PATCH /api/vendor/status', () => {
  it('closing blocks new orders but existing requests keep moving', async () => {
    const res = await api().patch('/api/vendor/status').set(bites.auth).send({ isOpen: false })
    expect(res.status).toBe(200)
    expect(res.body.vendor.isOpen).toBe(false)
    expect(await logged('Campus Bites set Closed')).toBeTruthy()

    const sandwich = await idOf(Offering, { name: 'Chicken sandwich' })
    const vendorId = res.body.vendor.id
    const order = await api().post('/api/requests/orders').set(visitor.auth).send({ vendorId, items: [{ offeringId: sandwich, qty: 1 }] })
    expect(order.status).toBe(422)
    expect(order.body.error.message).toMatch(/closed right now/)

    const accept = await api().patch('/api/requests/ORD-1001/status').set(bites.auth).send({ action: 'accept' })
    expect(accept.status).toBe(200)
    expect(accept.body.request.status).toBe('Preparing')
  })

  it('opens again', async () => {
    await api().patch('/api/vendor/status').set(bites.auth).send({ isOpen: false })
    const res = await api().patch('/api/vendor/status').set(bites.auth).send({ isOpen: true })
    expect(res.body.vendor.isOpen).toBe(true)
    expect(await logged('Campus Bites set Open')).toBeTruthy()
  })

  it('needs a true/false value', async () => {
    const res = await api().patch('/api/vendor/status').set(bites.auth).send({ isOpen: 'closed' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields.isOpen).toBe('Send isOpen as true (open) or false (closed).')
  })
})

describe('GET /api/vendor/dashboard', () => {
  it("counts only my business's requests by status group and lists the newest five", async () => {
    const res = await api().get('/api/vendor/dashboard').set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.vendor).toMatchObject({ name: 'Campus Bites', isOpen: true })
    expect(res.body.counts).toEqual({ pending: 1, active: 1, completed: 0, closed: 0 })
    expect(res.body.recent.map((r) => r.code).sort()).toEqual(['ORD-1001', 'ORD-1002'])
    expect(res.body.recent[0].actions.length).toBeGreaterThan(0)
  })

  it('updates when a request moves on', async () => {
    await api().patch('/api/requests/ORD-1001/status').set(bites.auth).send({ action: 'reject', reason: 'Out of stock.' })
    const res = await api().get('/api/vendor/dashboard').set(bites.auth)
    expect(res.body.counts).toEqual({ pending: 0, active: 1, completed: 0, closed: 1 })
  })
})

describe('/api/vendor/offerings', () => {
  it('lists only my offerings that are not removed', async () => {
    await Offering.updateOne({ name: 'Veggie wrap' }, { removed: true })
    const res = await api().get('/api/vendor/offerings').set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.offerings.map((o) => o.name)).toEqual(['Chicken sandwich', 'Fresh orange juice'])
  })

  it('adds an offering', async () => {
    const res = await api().post('/api/vendor/offerings').set(bites.auth).send({ name: ' Mint tea ', description: 'Hot tea.', price: 4.999 })
    expect(res.status).toBe(201)
    expect(res.body.offering).toMatchObject({ name: 'Mint tea', price: 5, available: true, removed: false })
    expect(await logged('Offering saved: Mint tea')).toBeTruthy()
  })

  it('needs a price for restaurants and barbers but not for laundry and stores', async () => {
    const meal = await api().post('/api/vendor/offerings').set(bites.auth).send({ name: 'Meal', description: 'Daily meal.' })
    expect(meal.status).toBe(400)
    expect(meal.body.error.fields).toEqual({ price: 'Price is required for this business type.' })
    const cut = await api().post('/api/vendor/offerings').set(barber.auth).send({ name: 'Kids cut', description: 'Short.', price: null })
    expect(cut.status).toBe(400)

    const ironing = await api().post('/api/vendor/offerings').set(laundry.auth).send({ name: 'Ironing', description: 'Ask in store.' })
    expect(ironing.status).toBe(201)
    expect(ironing.body.offering.price).toBeNull()
  })

  it('returns the S14 field messages', async () => {
    const res = await api().post('/api/vendor/offerings').set(bites.auth).send({ name: '', description: ' ', price: -1 })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      name: 'Offering name is required.',
      description: 'Description is required.',
      price: 'Enter a price of 0 or more.',
    })
  })

  it('edits an offering and toggles availability', async () => {
    const id = await idOf(Offering, { name: 'Fresh orange juice' })
    const edit = await api().patch(`/api/vendor/offerings/${id}`).set(bites.auth).send({ price: 9, description: 'Large cup.' })
    expect(edit.status).toBe(200)
    expect(edit.body.offering).toMatchObject({ price: 9, description: 'Large cup.', available: false })
    expect(await logged('Offering saved: Fresh orange juice')).toBeTruthy()

    const toggle = await api().patch(`/api/vendor/offerings/${id}`).set(bites.auth).send({ available: true })
    expect(toggle.body.offering.available).toBe(true)
    expect(await logged('Availability updated for Fresh orange juice')).toBeTruthy()
  })

  it('cannot remove the price of a restaurant item', async () => {
    const id = await idOf(Offering, { name: 'Chicken sandwich' })
    const res = await api().patch(`/api/vendor/offerings/${id}`).set(bites.auth).send({ price: null })
    expect(res.status).toBe(400)
    expect(res.body.error.fields.price).toBe('Price is required for this business type.')
  })

  it("treats another business's offering as not found", async () => {
    const haircut = await idOf(Offering, { name: 'Haircut' })
    expect((await api().patch(`/api/vendor/offerings/${haircut}`).set(bites.auth).send({ available: false })).status).toBe(404)
    expect((await api().delete(`/api/vendor/offerings/${haircut}`).set(bites.auth)).status).toBe(404)
    expect((await Offering.findById(haircut)).available).toBe(true)
  })

  it('soft-removes an offering, so past orders keep their copied name and price', async () => {
    const id = await idOf(Offering, { name: 'Chicken sandwich' })
    const res = await api().delete(`/api/vendor/offerings/${id}`).set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.offering).toMatchObject({ removed: true, available: false })
    expect(await logged('Offering removed: Chicken sandwich')).toBeTruthy()

    expect(await Offering.findById(id)).toBeTruthy()
    const list = await api().get('/api/vendor/offerings').set(bites.auth)
    expect(list.body.offerings.map((o) => o.name)).not.toContain('Chicken sandwich')
    const order = await Request.findOne({ code: 'ORD-1001' })
    expect(order.items[0]).toMatchObject({ name: 'Chicken sandwich', price: 15 })

    expect((await api().delete(`/api/vendor/offerings/${id}`).set(bites.auth)).status).toBe(404)
  })

  it('rejects a malformed id and an empty edit', async () => {
    expect((await api().delete('/api/vendor/offerings/abc').set(bites.auth)).status).toBe(400)
    const id = await idOf(Offering, { name: 'Chicken sandwich' })
    const empty = await api().patch(`/api/vendor/offerings/${id}`).set(bites.auth).send({})
    expect(empty.status).toBe(400)
    expect(empty.body.error.fields).toEqual({ form: 'Change at least one field.' })
  })
})

describe('/api/vendor/offers', () => {
  const offer = () => ({ title: ' Weekend combo ', description: 'Sandwich and juice.', startAt: at(1, '10:00'), endAt: at(3, '22:00') })

  it('lists my offers with a computed state', async () => {
    const res = await api().get('/api/vendor/offers').set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.offers).toHaveLength(1)
    expect(res.body.offers[0]).toMatchObject({ title: 'Sandwich and drink offer', state: 'active' })

    const states = async (account) => (await api().get('/api/vendor/offers').set(account.auth)).body.offers.map((f) => f.state)
    expect(await states(laundry)).toEqual(['expired'])
    expect(await states(await login('v2@demo.test'))).toEqual(['scheduled'])
  })

  it("shows the administrator's reason on a removed offer", async () => {
    const res = await api().get('/api/vendor/offers').set(barber.auth)
    expect(res.body.offers[0]).toMatchObject({
      title: 'Grooming promotion',
      state: 'removed',
      removedReason: 'The advertised service details were incomplete.',
    })
  })

  it('creates a scheduled offer', async () => {
    const res = await api().post('/api/vendor/offers').set(bites.auth).send(offer())
    expect(res.status).toBe(201)
    expect(res.body.offer).toMatchObject({ title: 'Weekend combo', state: 'scheduled', removed: false, startAt: at(1, '10:00') })
    expect(await logged('Offer saved: Weekend combo')).toBeTruthy()
  })

  it('returns the S16 field messages', async () => {
    const res = await api().post('/api/vendor/offers').set(bites.auth).send({ title: '', startAt: 'soon' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      title: 'Offer title is required.',
      description: 'Description is required.',
      startAt: 'Choose a start date and time.',
      endAt: 'Choose an end date and time.',
    })
  })

  it('needs the end after the start and in the future', async () => {
    const backwards = await api()
      .post('/api/vendor/offers')
      .set(bites.auth)
      .send({ ...offer(), endAt: at(1, '09:00') })
    expect(backwards.status).toBe(400)
    expect(backwards.body.error.fields).toEqual({ endAt: 'End time must be after the start time.' })

    const past = await api()
      .post('/api/vendor/offers')
      .set(bites.auth)
      .send({ ...offer(), startAt: at(-5, '10:00'), endAt: at(-2, '10:00') })
    expect(past.status).toBe(400)
    expect(past.body.error.fields).toEqual({ endAt: 'The end time must be in the future.' })
  })

  it('edits my offer and re-checks the dates against the saved ones', async () => {
    const id = await idOf(Offer, { title: 'Sandwich and drink offer' })
    const res = await api().patch(`/api/vendor/offers/${id}`).set(bites.auth).send({ title: 'Sandwich deal' })
    expect(res.status).toBe(200)
    expect(res.body.offer).toMatchObject({ title: 'Sandwich deal', state: 'active' })

    const saved = await Offer.findById(id)
    const bad = await api()
      .patch(`/api/vendor/offers/${id}`)
      .set(bites.auth)
      .send({ endAt: new Date(saved.startAt.getTime() - 60000).toISOString() })
    expect(bad.status).toBe(400)
    expect(bad.body.error.fields.endAt).toBe('End time must be after the start time.')
  })

  it('cannot edit an offer an administrator removed (422)', async () => {
    const id = await idOf(Offer, { title: 'Grooming promotion' })
    const res = await api().patch(`/api/vendor/offers/${id}`).set(barber.auth).send({ title: 'Fixed details' })
    expect(res.status).toBe(422)
    expect(res.body.error.message).toBe(
      'An administrator removed this offer, so it can no longer be edited. Reason: The advertised service details were incomplete.',
    )
  })

  it("treats another business's offer as not found", async () => {
    const id = await idOf(Offer, { title: 'Coffee morning' })
    expect((await api().patch(`/api/vendor/offers/${id}`).set(bites.auth).send({ title: 'Mine now' })).status).toBe(404)
    expect((await api().delete(`/api/vendor/offers/${id}`).set(bites.auth)).status).toBe(404)
  })

  it('removes my own offer and keeps it in the list as removed', async () => {
    const id = await idOf(Offer, { title: 'Sandwich and drink offer' })
    const res = await api().delete(`/api/vendor/offers/${id}`).set(bites.auth)
    expect(res.status).toBe(200)
    expect(res.body.offer).toMatchObject({ removed: true, removedReason: 'Removed by vendor.', state: 'removed' })
    expect(await logged('Offer removed: Sandwich and drink offer')).toBeTruthy()

    expect((await api().delete(`/api/vendor/offers/${id}`).set(bites.auth)).status).toBe(422)
    const edit = await api().patch(`/api/vendor/offers/${id}`).set(bites.auth).send({ title: 'Back' })
    expect(edit.status).toBe(422)
    expect(edit.body.error.message).toBe('This offer was removed, so it can no longer be edited.')
  })
})
