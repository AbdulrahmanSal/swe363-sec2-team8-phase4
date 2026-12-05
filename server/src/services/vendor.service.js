/**
 * Vendor workspace (S12–S16): the signed-in representative's own business only.
 * Every function takes the logged-in user and their business (req.vendor, set by requireAuth),
 * so a vendor can never read or change another business.
 *
 * Every function returns plain JSON or throws an AppError.
 */
import { Category, Offer, Offering, Request, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { listRequests } from './request.service.js'
import { statusGroup, ms } from '../shared/rules.js'

const PROFILE_FIELDS = ['name', 'description', 'location', 'email', 'phone', 'weeklyHours']

/** The business as JSON with its category name (Phase 4 shape + categoryName). */
async function profileJSON(vendor) {
  const json = vendor.toJSON()
  json.categoryId = String(vendor.categoryId)
  const category = await Category.findById(vendor.categoryId, { name: 1 })
  json.categoryName = category?.name ?? ''
  return json
}

// ── S13 business profile ────────────────────────────────────────────────────────

/** GET /api/vendor/profile */
export function getProfile(vendor) {
  return profileJSON(vendor)
}

/** PATCH /api/vendor/profile — only the profile fields; category and account status stay with the admin. */
export async function updateProfile(user, vendor, changes) {
  for (const field of PROFILE_FIELDS) {
    if (changes[field] !== undefined) vendor[field] = changes[field]
  }
  await vendor.save()
  await logActivity(`Business profile updated: ${vendor.name}`, user.name)
  return profileJSON(vendor)
}

// ── S12 open / closed ───────────────────────────────────────────────────────────

/**
 * PATCH /api/vendor/status — closing pauses NEW requests only (the requests API checks isOpen
 * through vendorUnavailableReason); requests already placed keep going.
 */
export async function setOpen(user, vendor, { isOpen }) {
  if (vendor.isOpen !== isOpen) {
    vendor.isOpen = isOpen
    await vendor.save()
    await logActivity(`${vendor.name} set ${isOpen ? 'Open' : 'Closed'}`, user.name)
  }
  return profileJSON(vendor)
}

// ── S12 dashboard ───────────────────────────────────────────────────────────────

/**
 * GET /api/vendor/dashboard — request counters for my business, grouped with statusGroup()
 * (the same grouping as the Phase 4 dashboard), and the 5 newest requests.
 * The recent list comes from the requests service, so each one has the same shape and
 * `actions` as GET /api/requests.
 */
export async function getDashboard(user, vendor) {
  const rows = await Request.aggregate([{ $match: { vendorId: vendor._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  const counts = { pending: 0, active: 0, completed: 0, closed: 0 }
  for (const { _id: status, n } of rows) counts[statusGroup(status)] += n

  const { requests: recent } = await listRequests(user, { page: 1, limit: 5 })
  return {
    vendor: { id: String(vendor._id), name: vendor.name, type: vendor.type, isOpen: vendor.isOpen },
    counts,
    recent,
  }
}

// ── S14 offerings ───────────────────────────────────────────────────────────────

/** Restaurants and barbers must list a price; laundry and stores may quote offline (null). */
const PRICE_REQUIRED = ['restaurant', 'barber']

function checkPrice(vendor, price) {
  if (price == null && PRICE_REQUIRED.includes(vendor.type)) {
    throw AppError.badRequest('Some fields are missing or not valid.', { price: 'Price is required for this business type.' })
  }
}

/** One of my offerings that is not removed; anything else (another vendor's, removed, unknown) is 404. */
async function findOwnOffering(vendor, id) {
  const offering = await Offering.findOne({ _id: id, vendorId: vendor._id, removed: false })
  if (!offering) throw AppError.notFound('This offering could not be found.')
  return offering
}

/** GET /api/vendor/offerings — my current menu or service list (removed ones are hidden). */
export async function listOfferings(vendor) {
  const offerings = await Offering.find({ vendorId: vendor._id, removed: false }).sort({ createdAt: 1, _id: 1 })
  return offerings.map((o) => o.toJSON())
}

/** POST /api/vendor/offerings */
export async function createOffering(user, vendor, body) {
  checkPrice(vendor, body.price)
  const offering = await Offering.create({ ...body, vendorId: vendor._id, removed: false })
  await logActivity(`Offering saved: ${offering.name}`, user.name)
  return offering.toJSON()
}

/** PATCH /api/vendor/offerings/:id — edit, or switch available on/off. */
export async function updateOffering(user, vendor, id, changes) {
  const offering = await findOwnOffering(vendor, id)
  if ('price' in changes && changes.price !== undefined) checkPrice(vendor, changes.price)

  const onlyAvailability = Object.keys(changes).every((k) => k === 'available' || changes[k] === undefined)
  for (const [field, value] of Object.entries(changes)) {
    if (value !== undefined) offering[field] = value
  }
  await offering.save()
  await logActivity(onlyAvailability ? `Availability updated for ${offering.name}` : `Offering saved: ${offering.name}`, user.name)
  return offering.toJSON()
}

/**
 * DELETE /api/vendor/offerings/:id — soft remove: the record stays (removed: true) so past orders
 * and bookings still show the name and price they copied, but it leaves the menu and cannot be ordered.
 */
export async function removeOffering(user, vendor, id) {
  const offering = await findOwnOffering(vendor, id)
  offering.removed = true
  offering.available = false
  await offering.save()
  await logActivity(`Offering removed: ${offering.name}`, user.name)
  return offering.toJSON()
}

// ── S16 offers ──────────────────────────────────────────────────────────────────

/** removedReason saved when the vendor removes their own offer (same text as Phase 4). */
export const VENDOR_REMOVED_REASON = 'Removed by vendor.'

/** Offer state from its dates, like offerState() on S16: scheduled, active, expired or removed. */
export function offerState(offer, now = Date.now()) {
  if (offer.removed) return 'removed'
  if (ms(offer.startAt) > now) return 'scheduled'
  return ms(offer.endAt) > now ? 'active' : 'expired'
}

const offerJSON = (offer, now) => ({ ...offer.toJSON(), state: offerState(offer, now) })

async function findOwnOffer(vendor, id) {
  const offer = await Offer.findOne({ _id: id, vendorId: vendor._id })
  if (!offer) throw AppError.notFound('This offer could not be found.')
  return offer
}

/** End after start, and end still in the future. Field messages match the S16 form. */
function checkOfferDates(startAt, endAt, now) {
  if (ms(endAt) <= ms(startAt)) {
    throw AppError.badRequest('Some fields are missing or not valid.', { endAt: 'End time must be after the start time.' })
  }
  if (ms(endAt) <= now) {
    throw AppError.badRequest('Some fields are missing or not valid.', { endAt: 'The end time must be in the future.' })
  }
}

/** GET /api/vendor/offers — all my offers, newest start first, including removed ones with the reason. */
export async function listOffers(vendor, now = Date.now()) {
  const offers = await Offer.find({ vendorId: vendor._id }).sort({ startAt: -1, _id: -1 })
  return offers.map((f) => offerJSON(f, now))
}

/** POST /api/vendor/offers */
export async function createOffer(user, vendor, body, now = Date.now()) {
  checkOfferDates(body.startAt, body.endAt, now)
  const offer = await Offer.create({ ...body, vendorId: vendor._id, removed: false, removedReason: '' })
  await logActivity(`Offer saved: ${offer.title}`, user.name)
  return offerJSON(offer, now)
}

/** PATCH /api/vendor/offers/:id — refused (422) once the offer was removed, by the vendor or an administrator. */
export async function updateOffer(user, vendor, id, changes, now = Date.now()) {
  const offer = await findOwnOffer(vendor, id)
  if (offer.removed) {
    throw AppError.unprocessable(
      offer.removedReason && offer.removedReason !== VENDOR_REMOVED_REASON
        ? `An administrator removed this offer, so it can no longer be edited. Reason: ${offer.removedReason}`
        : 'This offer was removed, so it can no longer be edited.',
    )
  }
  if (changes.startAt !== undefined || changes.endAt !== undefined) {
    checkOfferDates(changes.startAt ?? offer.startAt, changes.endAt ?? offer.endAt, now)
  }
  for (const [field, value] of Object.entries(changes)) {
    if (value !== undefined) offer[field] = value
  }
  await offer.save()
  await logActivity(`Offer saved: ${offer.title}`, user.name)
  return offerJSON(offer, now)
}

/** DELETE /api/vendor/offers/:id — the vendor takes down their own offer (kept, with removed: true). */
export async function removeOffer(user, vendor, id, now = Date.now()) {
  const offer = await findOwnOffer(vendor, id)
  if (offer.removed) throw AppError.unprocessable('This offer is already removed.')
  offer.removed = true
  offer.removedReason = VENDOR_REMOVED_REASON
  await offer.save()
  await logActivity(`Offer removed: ${offer.title}`, user.name)
  return offerJSON(offer, now)
}
