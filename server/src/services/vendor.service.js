/**
 * Vendor workspace (S12–S16): the signed-in representative's own business only.
 * Every function takes the logged-in user and their business (req.vendor, set by requireAuth),
 * so a vendor can never read or change another business.
 *
 * Every function returns plain JSON or throws an AppError.
 */
import { Category, Request, logActivity } from '../models/index.js'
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
