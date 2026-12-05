// Schema rules checked with doc.validate(), which needs no database connection.
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import { User, Vendor, Offer, Offering, BarberAppointment, RestaurantOrder, LaundryPickup, Request } from '../../src/models/index.js'

const id = () => new mongoose.Types.ObjectId()

async function errorsOf(doc) {
  try {
    await doc.validate()
    return {}
  } catch (err) {
    return Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]))
  }
}

describe('User', () => {
  it('requires a business for vendor accounts and a valid email', async () => {
    const errors = await errorsOf(new User({ name: 'X', email: 'not-an-email', passwordHash: 'h', role: 'vendor' }))
    expect(errors).toMatchObject({ email: 'Enter a valid email address.', vendorId: 'A vendor account must be linked to a business.' })
  })

  it('never puts the password hash in JSON and exposes id', () => {
    const json = new User({ name: 'A', email: 'A@B.co', passwordHash: 'secret-hash' }).toJSON()
    expect(json.passwordHash).toBeUndefined()
    expect(json._id).toBeUndefined()
    expect(json).toMatchObject({ email: 'a@b.co', role: 'visitor', club: '' })
    expect(typeof json.id).toBe('string')
  })
})

describe('Vendor', () => {
  it('fills seven default opening days', async () => {
    const v = new Vendor({ name: 'Shop', type: 'store', categoryId: id() })
    expect(await errorsOf(v)).toEqual({})
    expect(v.weeklyHours.map((h) => h.day)).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
    expect(v.accountStatus).toBe('pending')
  })

  it('checks type, phone and opening hours', async () => {
    const errors = await errorsOf(
      new Vendor({ name: 'Shop', type: 'cafe', categoryId: id(), phone: '123', weeklyHours: [{ day: 'Sunday', open: '18:00', close: '09:00' }] }),
    )
    expect(Object.keys(errors).sort()).toEqual(['phone', 'type', 'weeklyHours', 'weeklyHours.0.close'])
  })
})

describe('Offer and Offering', () => {
  it('needs the end after the start', async () => {
    expect(await errorsOf(new Offer({ vendorId: id(), title: 'T', startAt: '2026-12-10', endAt: '2026-12-01' }))).toEqual({
      endAt: 'The end date must be after the start date.',
    })
  })

  it('allows a null price but not a negative one', async () => {
    expect(await errorsOf(new Offering({ vendorId: id(), name: 'Dry cleaning', price: null }))).toEqual({})
    expect(await errorsOf(new Offering({ vendorId: id(), name: 'X', price: -1 }))).toEqual({ price: 'The price cannot be negative.' })
  })
})

describe('Request discriminators', () => {
  const base = () => ({ code: 'X-1', vendorId: id(), visitorId: id() })

  it('stores each type in the same collection with a type key', () => {
    expect(RestaurantOrder.collection.collectionName).toBe(Request.collection.collectionName)
    expect(new LaundryPickup({ ...base() }).type).toBe('laundry')
  })

  it('only allows statuses of the request type', async () => {
    const appt = new BarberAppointment({ ...base(), serviceId: id(), serviceName: 'Haircut', slot: new Date(), status: 'Preparing' })
    expect(await errorsOf(appt)).toEqual({ status: 'This status does not exist for this request type.' })
  })

  it('holds the barber slot only while Pending or Accepted', async () => {
    const appt = new BarberAppointment({ ...base(), serviceId: id(), serviceName: 'Haircut', slot: new Date() })
    await appt.validate()
    expect(appt.slotHeld).toBe(true)
    appt.status = 'Cancelled'
    await appt.validate()
    expect(appt.slotHeld).toBe(false)
    expect(appt.toJSON().slotHeld).toBeUndefined()
  })

  it('needs at least one order item', async () => {
    expect(await errorsOf(new RestaurantOrder({ ...base(), items: [], total: 0 }))).toEqual({ items: 'An order needs at least one item.' })
  })

  it('declares the one-booking-per-slot index', () => {
    const slotIndex = Request.schema.indexes().find(([, opts]) => opts.name === 'one_live_booking_per_slot')
    expect(slotIndex).toEqual([{ vendorId: 1, slot: 1 }, expect.objectContaining({ unique: true, partialFilterExpression: { slotHeld: true } })])
  })
})
