/**
 * Vendor workspace (S12–S16): the signed-in representative's own business only.
 * Every function takes the logged-in user and their business (req.vendor, set by requireAuth),
 * so a vendor can never read or change another business.
 *
 * Every function returns plain JSON or throws an AppError.
 */
import { Category, Offering, Request, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { listRequests } from './request.service.js'
import { statusGroup } from '../shared/rules.js'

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
