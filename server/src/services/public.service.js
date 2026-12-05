import { Announcement, Category, Event, Match, Offer, Offering, Vendor } from '../models/index.js'
import { ms } from '../shared/rules.js'
import { AppError } from '../utils/AppError.js'

const nameCollation = { locale: 'en', strength: 2 }

export async function listCategories() {
  const categories = await Category.find().sort({ name: 1, _id: 1 }).collation(nameCollation)
  return categories.map(({ id, name }) => ({ id, name }))
}


function serializeVendor(document) {
  const vendor = document.toJSON()
  vendor.categoryName = vendor.categoryId?.name ?? ''
  vendor.categoryId = vendor.categoryId?.id ?? null
  return vendor
}

function activeOffers(now) {
  return { removed: { $ne: true }, startAt: { $lte: now }, endAt: { $gt: now } }
}

export async function listVendors({ search, categoryId, type }) {
  const filter = { accountStatus: 'active' }
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  if (categoryId) filter.categoryId = categoryId
  if (type) filter.type = type

  const vendors = await Vendor.find(filter)
    .sort({ name: 1, _id: 1 })
    .collation(nameCollation)
    .populate('categoryId', 'name')
  return vendors.map(serializeVendor)
}

export async function getVendor(id) {
  const vendor = await Vendor.findOne({ _id: id, accountStatus: 'active' }).populate('categoryId', 'name')
  if (!vendor) throw AppError.notFound('This business could not be found.')

  const [offerings, offers] = await Promise.all([
    Offering.find({ vendorId: id, removed: { $ne: true } }).sort({ name: 1, _id: 1 }).collation(nameCollation),
    Offer.find({ vendorId: id, ...activeOffers(new Date()) }).sort({ startAt: -1, _id: -1 }),
  ])
  return { vendor: serializeVendor(vendor), offerings, offers }
}

const publicRecord = { removed: { $ne: true } }

async function announcementsAt(now) {
  const records = await Announcement.find({ ...publicRecord, publishAt: { $lte: now } })
  return records.map(({ id, title, message, publishAt }) => ({
    id, kind: 'announcements', title, text: message, date: publishAt.toISOString(),
  }))
}

async function eventsAt(now) {
  const records = await Event.find({ ...publicRecord, status: 'approved', endAt: { $gt: now } })
  return records.map(({ id, title, description, club, location, startAt, endAt }) => ({
    id, kind: 'events', title, text: description, club, location,
    date: startAt.toISOString(), start: startAt.toISOString(), end: endAt.toISOString(),
  }))
}

async function offersAt(now) {
  const records = await Offer.aggregate([
    { $match: activeOffers(now) },
    { $lookup: { from: Vendor.collection.name, localField: 'vendorId', foreignField: '_id', as: 'vendor' } },
    { $unwind: '$vendor' },
    { $match: { 'vendor.accountStatus': 'active' } },
    { $project: { title: 1, description: 1, startAt: 1, endAt: 1, vendorId: 1, vendorName: '$vendor.name' } },
  ])
  return records.map(({ _id, title, description, startAt, endAt, vendorId, vendorName }) => ({
    id: String(_id), kind: 'offers', title, text: description, vendorId: String(vendorId), vendorName,
    date: startAt.toISOString(), start: startAt.toISOString(), end: endAt.toISOString(),
  }))
}

async function matchesAt(now) {
  const records = await Match.find({ ...publicRecord, publishAt: { $lte: now }, matchAt: { $gt: now } })
  return records.map(({ id, teamA, teamB, location, matchAt }) => ({
    id, kind: 'matches', title: `${teamA} vs ${teamB}`, text: `Showing at ${location}`,
    date: matchAt.toISOString(), start: matchAt.toISOString(),
  }))
}

const feedSources = {
  announcements: announcementsAt,
  events: eventsAt,
  offers: offersAt,
  matches: matchesAt,
}

export async function listFeed({ kind }) {
  const now = new Date()
  const sources = kind === 'all' ? Object.values(feedSources) : [feedSources[kind]]
  const items = (await Promise.all(sources.map((load) => load(now)))).flat()
  return items.sort((left, right) => ms(right.date) - ms(left.date) || left.id.localeCompare(right.id))
}
