import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Announcement, Event, Match, Offer, Offering, User, Vendor } from '../../src/models/index.js'
import { api, login } from '../helpers/api.js'
import { closeTestDB, connectTestDB, resetData } from '../helpers/db.js'

beforeAll(connectTestDB)
beforeEach(resetData)
afterEach(() => vi.useRealTimers())
afterAll(closeTestDB)

const now = new Date('2026-12-06T12:00:00.000Z')
const at = (minutes) => new Date(now.getTime() + minutes * 60000)

describe('public categories and vendors', () => {
  it('lists only the category id and name in alphabetical order for guests and users', async () => {
    const guest = await api().get('/api/categories').expect(200)
    const { auth } = await login('visitor@demo.test')
    const signedIn = await api().get('/api/categories').set(auth).expect(200)
    const { categories } = guest.body

    expect(categories.length).toBeGreaterThan(0)
    expect(categories.map(({ name }) => name)).toEqual(categories.map(({ name }) => name).sort())
    expect(categories[0]).toEqual({ id: expect.stringMatching(/^[a-f\d]{24}$/), name: expect.any(String) })
    expect(signedIn.body).toEqual(guest.body)
  })

  it('sorts active vendors, joins category names and combines literal search, category and type', async () => {
    const { body: { vendors } } = await api().get('/api/vendors').expect(200)
    expect(vendors.map(({ name }) => name)).toEqual(vendors.map(({ name }) => name).sort())
    expect(vendors.length).toBeGreaterThan(0)
    expect(vendors.every(({ accountStatus }) => accountStatus === 'active')).toBe(true)
    const blank = await api().get('/api/vendors?search=&categoryId=&type=').expect(200)
    expect(blank.body.vendors).toEqual(vendors)

    const bites = vendors.find(({ name }) => name === 'Campus Bites')
    expect(bites).toMatchObject({ categoryName: 'Restaurants', type: 'restaurant', isOpen: true })
    const filtered = await api().get('/api/vendors').query({
      search: '  CAMPUS  ', categoryId: bites.categoryId, type: 'restaurant',
    }).expect(200)
    expect(filtered.body.vendors).toEqual([bites])

    await Vendor.findByIdAndUpdate(bites.id, { name: 'Campus (Bites)' })
    const literal = await api().get('/api/vendors').query({ search: '(bites)' }).expect(200)
    expect(literal.body.vendors.map(({ id }) => id)).toEqual([bites.id])
  })

  it('rejects invalid filters and ids', async () => {
    const list = await api().get('/api/vendors').query({ categoryId: 'abc', type: 'cafe', search: 'a'.repeat(81) }).expect(400)
    expect(Object.keys(list.body.error.fields)).toEqual(expect.arrayContaining(['categoryId', 'type', 'search']))
    const profile = await api().get('/api/vendors/abc').expect(400)
    expect(profile.body.error.fields).toHaveProperty('id')
  })

  it('returns 404 for unknown, pending, suspended and archived vendors', async () => {
    await api().get('/api/vendors/aaaaaaaaaaaaaaaaaaaaaaaa').expect(404)
    for (const name of ['New Snack Corner', 'Former Cafe']) {
      const vendor = await Vendor.findOne({ name })
      await api().get(`/api/vendors/${vendor.id}`).expect(404)
    }
    const archived = await Vendor.findOneAndUpdate(
      { name: 'Campus Barber' }, { accountStatus: 'archived' }, { returnDocument: 'after' },
    )
    await api().get(`/api/vendors/${archived.id}`).expect(404)
  })

  it('returns unavailable offerings and only current, visible offers for this vendor', async () => {
    vi.setSystemTime(now)
    const bites = await Vendor.findOne({ name: 'Campus Bites' })
    const barber = await Vendor.findOne({ name: 'Campus Barber' })
    await Offering.deleteMany({})
    await Offering.insertMany([
      { vendorId: bites.id, name: 'Available item' },
      { vendorId: bites.id, name: 'Unavailable item', available: false },
      { vendorId: bites.id, name: 'Removed item', removed: true },
      { vendorId: barber.id, name: 'Other vendor item' },
    ])
    await Offer.deleteMany({})
    await Offer.insertMany([
      { vendorId: bites.id, title: 'Starts now', startAt: at(0), endAt: at(1) },
      { vendorId: bites.id, title: 'Ends now', startAt: at(-1), endAt: at(0) },
      { vendorId: bites.id, title: 'Scheduled', startAt: at(1), endAt: at(2) },
      { vendorId: bites.id, title: 'Removed', startAt: at(-1), endAt: at(1), removed: true },
      { vendorId: barber.id, title: 'Other vendor offer', startAt: at(-1), endAt: at(1) },
    ])

    const { body } = await api().get(`/api/vendors/${bites.id}`).expect(200)
    expect(body.vendor).toMatchObject({ id: bites.id, categoryName: 'Restaurants' })
    expect(body.offerings.map(({ name, available }) => [name, available])).toEqual([
      ['Available item', true], ['Unavailable item', false],
    ])
    expect(body.offers.map(({ title }) => title)).toEqual(['Starts now'])
  })
})

describe('public feed', () => {
  it('validates the kind filter', async () => {
    const result = await api().get('/api/feed?kind=pending').expect(400)
    expect(result.body.error.fields).toHaveProperty('kind')
  })

  it('matches the publication, event and offer boundaries and sorts every kind together', async () => {
    vi.setSystemTime(now)
    const [active, suspended, representative] = await Promise.all([
      Vendor.findOne({ name: 'Campus Bites' }),
      Vendor.findOne({ name: 'Former Cafe' }),
      User.findOne({ email: 'club@demo.test' }),
    ])
    await Promise.all([Announcement.deleteMany({}), Event.deleteMany({}), Offer.deleteMany({}), Match.deleteMany({})])

    const event = { club: 'Computing Club', submittedBy: representative.id, description: 'Club meeting', location: 'Mall stage' }
    const match = { teamB: 'B', location: 'Food court' }
    await Promise.all([
      Announcement.insertMany([
        { title: 'Published now', message: 'Open to all.', publishAt: at(0) },
        { title: 'Future announcement', message: 'Future.', publishAt: at(1) },
        { title: 'Removed announcement', message: 'Removed.', publishAt: at(-1), removed: true },
      ]),
      Event.insertMany([
        { ...event, title: 'Upcoming event', startAt: at(30), endAt: at(90), status: 'approved' },
        { ...event, title: 'Ongoing event', startAt: at(-5), endAt: at(5), status: 'approved' },
        { ...event, title: 'Ended event', startAt: at(-15), endAt: at(0), status: 'approved' },
        { ...event, title: 'Pending event', startAt: at(10), endAt: at(60), status: 'pending' },
        { ...event, title: 'Rejected event', startAt: at(10), endAt: at(60), status: 'rejected' },
      ]),
      Match.insertMany([
        { ...match, teamA: 'Upcoming', publishAt: at(0), matchAt: at(15) },
        { ...match, teamA: 'Future publication', publishAt: at(1), matchAt: at(15) },
        { ...match, teamA: 'Already starting', publishAt: at(-5), matchAt: at(0) },
        { ...match, teamA: 'Removed match', publishAt: at(-5), matchAt: at(15), removed: true },
      ]),
      Offer.insertMany([
        { vendorId: active.id, title: 'Active offer', startAt: at(-1), endAt: at(1) },
        { vendorId: active.id, title: 'Expired offer', startAt: at(-10), endAt: at(0) },
        { vendorId: active.id, title: 'Future offer', startAt: at(1), endAt: at(4) },
        { vendorId: active.id, title: 'Removed offer', startAt: at(-2), endAt: at(4), removed: true },
        { vendorId: suspended.id, title: 'Suspended vendor offer', startAt: at(-2), endAt: at(4) },
      ]),
    ])

    const { body: { items } } = await api().get('/api/feed').expect(200)
    expect(items.map(({ title }) => title)).toEqual([
      'Upcoming event', 'Upcoming vs B', 'Published now', 'Active offer', 'Ongoing event',
    ])
    expect(items[0]).toMatchObject({ kind: 'events', date: at(30).toISOString(), location: 'Mall stage' })
    expect(items[3]).toMatchObject({ kind: 'offers', vendorId: active.id, vendorName: active.name })

    for (const kind of ['announcements', 'events', 'offers', 'matches', 'all']) {
      const filtered = await api().get('/api/feed').query({ kind }).expect(200)
      expect(filtered.body.items).toEqual(kind === 'all' ? items : items.filter((item) => item.kind === kind))
    }
  })
})
