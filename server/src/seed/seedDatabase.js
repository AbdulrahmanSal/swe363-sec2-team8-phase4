/**
 * Fills the database with the Phase 4 demo data (src/data/mockData.js → createSeedData()).
 * The Phase 4 string ids ('v1', 'u1', 'o6' ...) become MongoDB ObjectIds; every reference is
 * translated with the same map, so all links between records stay correct.
 * Request numbers keep their Phase 4 value as `code` (ORD-1001 ...), and the counter continues after them.
 *
 * Used by `npm run seed` and by the tests.
 */
import mongoose from 'mongoose'
import { createSeedData, DEMO_PASSWORD } from '../../../src/data/mockData.js'
import {
  User,
  Category,
  Vendor,
  Offering,
  Offer,
  Announcement,
  Match,
  Event,
  Activity,
  Counter,
  Request,
  REQUEST_MODELS,
} from '../models/index.js'

const ALL_MODELS = [User, Category, Vendor, Offering, Offer, Announcement, Match, Event, Activity, Counter, Request]

/** Gives every Phase 4 id one ObjectId and translates references with it. */
function idMapper() {
  const ids = new Map()
  return (oldId) => {
    if (oldId == null || oldId === '') return undefined
    if (!ids.has(oldId)) ids.set(oldId, new mongoose.Types.ObjectId())
    return ids.get(oldId)
  }
}

/** Strips the Phase 4 `id` and adds `_id`. */
const withId = (record, oid) => {
  const { id, ...rest } = record
  return { _id: oid(id), ...rest }
}

/**
 * Deletes all data and inserts the demo records.
 * @returns counts per collection, for the console summary
 */
export async function seedDatabase() {
  const data = createSeedData()
  const oid = idMapper()

  for (const Model of ALL_MODELS) await Model.deleteMany({})
  // Create the indexes now (including the barber slot index) instead of waiting for the first query.
  for (const Model of ALL_MODELS) await Model.syncIndexes()

  // One hash for all demo accounts; they share the Phase 4 demo password.
  const passwordHash = await User.hashPassword(DEMO_PASSWORD)

  await Category.insertMany(data.categories.map((c) => withId(c, oid)))
  await Vendor.insertMany(data.vendors.map((v) => ({ ...withId(v, oid), categoryId: oid(v.categoryId) })))
  await User.insertMany(
    // The plain Phase 4 password is dropped; only the hash is stored.
    data.users.map((u) => {
      const { password: _plain, ...rest } = u
      return { ...withId(rest, oid), passwordHash, vendorId: oid(u.vendorId) }
    }),
  )
  await Offering.insertMany(data.offerings.map((o) => ({ ...withId(o, oid), vendorId: oid(o.vendorId) })))
  await Offer.insertMany(data.offers.map((f) => ({ ...withId(f, oid), vendorId: oid(f.vendorId) })))
  await Event.insertMany(data.events.map((e) => ({ ...withId(e, oid), submittedBy: oid(e.submittedBy) })))
  await Announcement.insertMany(data.announcements.map((n) => withId(n, oid)))
  await Match.insertMany(data.matches.map((m) => withId(m, oid)))
  await Activity.insertMany(data.activity.map((a) => withId(a, oid)))

  // Requests go through their type's model so the type fields and slot index are applied.
  for (const r of data.requests) {
    const { id, ...rest } = r
    const doc = { ...rest, _id: oid(id), code: id, vendorId: oid(r.vendorId), visitorId: oid(r.visitorId) }
    if (r.type === 'restaurant') doc.items = r.items.map(({ id: offeringId, ...item }) => ({ ...item, offeringId: oid(offeringId) }))
    else doc.serviceId = oid(r.serviceId)
    await REQUEST_MODELS[r.type].create(doc)
  }

  const highest = Math.max(...data.requests.map((r) => Number(r.id.split('-').at(1))))
  await Counter.create({ _id: 'requests', seq: highest })

  const counts = {}
  for (const Model of ALL_MODELS) counts[Model.collection.collectionName] = await Model.countDocuments()
  return counts
}
