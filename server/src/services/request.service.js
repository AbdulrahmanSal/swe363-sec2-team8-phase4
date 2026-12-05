/**
 * Service requests: create, list, view, change status, reschedule (VIS04–VIS07, VEN05).
 * Ported from src/data/requestService.js to MongoDB. The status rules themselves are NOT copied:
 * applyAction / getActions / canReschedule come from src/utils/requestStatus.js and the slot
 * list from src/utils/booking.js, so the API and the Phase 4 screens follow the same rules.
 *
 * Every function takes the logged-in user and already-validated input, and returns plain JSON
 * or throws an AppError.
 */
import mongoose from 'mongoose'
import {
  Vendor,
  Offering,
  Request,
  REQUEST_MODELS,
  REQUEST_PREFIX,
  BarberAppointment,
  Counter,
  logActivity,
} from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import {
  applyAction,
  getActions,
  canReschedule,
  slotsFor,
  vendorUnavailableReason,
  REQUEST_TYPE_LABELS,
  FINAL_STATUSES,
  riyadhDate,
  fmt,
} from '../shared/rules.js'

// ── helpers ─────────────────────────────────────────────────────────────────────

/** Document → plain JSON with ISO date strings (the shape the Phase 4 rule functions expect). */
const plain = (doc) => JSON.parse(JSON.stringify(doc))

const toISO = (value) => new Date(value).toISOString()

/** The role whose buttons apply to this user ('admin' sees requests but has no actions in Phase 4). */
const ruleRole = (user) => (user.role === 'visitor' || user.role === 'vendor' ? user.role : null)

/**
 * Request JSON for the client: the Phase 4 fields, plus
 *   vendor  { id, name, type, location }     (vendorId stays the id string)
 *   visitor { id, name }                     (visitorId stays the id string)
 *   actions what this user may do now, from getActions() — the front end can draw buttons from it.
 */
function serialize(doc, user, now = Date.now()) {
  const json = plain(doc)
  if (json.vendorId && typeof json.vendorId === 'object') {
    const { id, name, type, location } = json.vendorId
    json.vendor = { id, name, type, location }
    json.vendorId = id
  }
  if (json.visitorId && typeof json.visitorId === 'object') {
    json.visitor = { id: json.visitorId.id, name: json.visitorId.name }
    json.visitorId = json.visitorId.id
  }
  const role = ruleRole(user)
  json.actions = role ? getActions(json, role, now) : []
  return json
}

const POPULATE = [
  { path: 'vendorId', select: 'name type location' },
  { path: 'visitorId', select: 'name' },
]

async function nextCode(type) {
  const seq = await Counter.next('requests')
  return `${REQUEST_PREFIX[type]}-${seq}`
}

/** Loads an active, open vendor of the expected type, or throws with the Phase 4 message. */
async function loadVendorFor(type, vendorId, wrongTypeMessage) {
  const vendor = await Vendor.findById(vendorId)
  if (!vendor) throw AppError.notFound('This business could not be found.')
  const unavailable = vendorUnavailableReason(vendor)
  if (unavailable) throw AppError.unprocessable(unavailable)
  if (vendor.type !== type) throw AppError.unprocessable(wrongTypeMessage)
  return vendor
}

async function loadService(vendor, serviceId, message) {
  const service = await Offering.findOne({ _id: serviceId, vendorId: vendor._id })
  if (!service || service.removed || !service.available) throw AppError.unprocessable(message, { serviceId: message })
  return service
}

/** Same checks as slotProblem() in src/data/requestService.js; the "already booked" check is in the database. */
function checkSlot(vendor, slotISO, now) {
  const slotMs = Date.parse(slotISO)
  if (!slotsFor(plain(vendor), riyadhDate(0, slotMs)).includes(slotISO)) {
    return 'Choose a time within the barbershop opening hours.'
  }
  if (!(slotMs > now)) return 'Choose a time in the future.'
  return ''
}

/** Saves, turning the unique slot index violation into a clear 409. */
async function saveHoldingSlot(doc) {
  try {
    return await doc.save()
  } catch (err) {
    if (err?.code === 11000 && err.keyPattern?.slot) {
      throw AppError.conflict('That slot was just booked. Choose another time.', { slot: 'That slot was just booked. Choose another time.' })
    }
    throw err
  }
}

function firstHistory(user, now) {
  return [{ status: 'Pending', at: new Date(now), by: user.name, reason: '' }]
}

async function created(doc, vendor, user) {
  await logActivity(`${REQUEST_TYPE_LABELS[doc.type]} ${doc.code} submitted to ${vendor.name}`, user.name)
  await doc.populate(POPULATE)
  return serialize(doc, user)
}

// ── create ──────────────────────────────────────────────────────────────────────

/** VIS04 — restaurant pickup order. Names and prices are copied from the menu; the total is computed here. */
export async function createOrder(user, { vendorId, items }, now = Date.now()) {
  const vendor = await loadVendorFor('restaurant', vendorId, 'This business does not take pickup orders.')
  const offerings = await Offering.find({ _id: { $in: items.map((i) => i.offeringId) }, vendorId: vendor._id })
  const byId = new Map(offerings.map((o) => [String(o._id), o]))

  const lines = []
  for (const { offeringId, qty } of items) {
    const o = byId.get(offeringId)
    if (!o || o.removed) throw AppError.unprocessable('An item in your cart is no longer on the menu. Review your cart.')
    if (!o.available) throw AppError.unprocessable(`${o.name} is no longer available. Remove it to continue.`)
    if (o.price == null) throw AppError.unprocessable(`${o.name} has no listed price, so it cannot be ordered online. Ask the vendor.`)
    lines.push({ offeringId: o._id, name: o.name, price: o.price, qty })
  }
  // Rounded to halalas to avoid floating-point leftovers such as 0.30000000000000004.
  const total = Math.round(lines.reduce((sum, l) => sum + l.price * l.qty, 0) * 100) / 100

  const doc = await REQUEST_MODELS.restaurant.create({
    code: await nextCode('restaurant'),
    vendorId: vendor._id,
    visitorId: user._id,
    items: lines,
    total,
    history: firstHistory(user, now),
  })
  return created(doc, vendor, user)
}

/** VIS05 — barber appointment. The slot is held immediately (Pending), one booking per slot. */
export async function createAppointment(user, { vendorId, serviceId, slot }, now = Date.now()) {
  const vendor = await loadVendorFor('barber', vendorId, 'This business does not take barber appointments.')
  const service = await loadService(vendor, serviceId, 'Choose an available service.')
  const slotISO = toISO(slot)
  const problem = checkSlot(vendor, slotISO, now)
  if (problem) throw AppError.unprocessable(problem, { slot: problem })

  const doc = new BarberAppointment({
    code: await nextCode('barber'),
    vendorId: vendor._id,
    visitorId: user._id,
    serviceId: service._id,
    serviceName: service.name,
    price: service.price,
    slot: slotISO,
    history: firstHistory(user, now),
  })
  await saveHoldingSlot(doc)
  return created(doc, vendor, user)
}

/** VIS06 — laundry pickup. The preferred time is a wish; the vendor confirms the real time when accepting. */
export async function createLaundry(user, { vendorId, serviceId, pickupLocation, preferredAt, notes }, now = Date.now()) {
  const vendor = await loadVendorFor('laundry', vendorId, 'This business does not take laundry pickup requests.')
  const service = await loadService(vendor, serviceId, 'Choose a laundry service.')
  if (!(Date.parse(preferredAt) > now)) {
    throw AppError.unprocessable('The preferred time must be in the future.', { preferredAt: 'The preferred time must be in the future.' })
  }

  const doc = await REQUEST_MODELS.laundry.create({
    code: await nextCode('laundry'),
    vendorId: vendor._id,
    visitorId: user._id,
    serviceId: service._id,
    serviceName: service.name,
    pickupLocation,
    preferredAt: toISO(preferredAt),
    confirmedAt: null,
    notes,
    history: firstHistory(user, now),
  })
  return created(doc, vendor, user)
}

// ── read ────────────────────────────────────────────────────────────────────────

/** Which requests a user may see: visitors their own, vendors their business's, admins all. */
function scopeFor(user) {
  if (user.role === 'visitor') return { visitorId: user._id }
  if (user.role === 'vendor') return { vendorId: user.vendorId }
  return {}
}

/** Status filters for the dashboard groups (same grouping as statusGroup() in requestStatus.js). */
const GROUP_FILTER = {
  pending: { status: 'Pending' },
  completed: { status: 'Completed' },
  closed: { status: { $in: FINAL_STATUSES.filter((s) => s !== 'Completed') } },
  active: { status: { $nin: ['Pending', ...FINAL_STATUSES] } },
}

/** GET /api/requests — list with filters, paging and the dashboard counters. */
export async function listRequests(user, { type, status, group, vendorId, page, limit }) {
  const scope = scopeFor(user)
  if (vendorId && user.role === 'admin') scope.vendorId = new mongoose.Types.ObjectId(vendorId)
  if (type) scope.type = type

  const filter = { ...scope, ...(group ? GROUP_FILTER[group] : {}) }
  // status and group together: the status must also belong to the group, otherwise nothing matches.
  if (status) filter.status = !group || matchesGroup(status, group) ? status : { $in: [] }

  const [docs, total, counts] = await Promise.all([
    Request.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE),
    Request.countDocuments(filter),
    countByGroup(scope),
  ])
  const now = Date.now()
  return { requests: docs.map((d) => serialize(d, user, now)), page, limit, total, counts }
}

function matchesGroup(status, group) {
  if (group === 'pending') return status === 'Pending'
  if (group === 'completed') return status === 'Completed'
  if (group === 'closed') return ['Rejected', 'Cancelled'].includes(status)
  return !['Pending', ...FINAL_STATUSES].includes(status)
}

/** { pending, active, completed, closed } for the counters on S09 and S12 (ignores status/group filters). */
async function countByGroup(scope) {
  const rows = await Request.aggregate([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  const counts = { pending: 0, active: 0, completed: 0, closed: 0 }
  for (const { _id: status, n } of rows) {
    const group = Object.keys(counts).find((g) => matchesGroup(status, g))
    counts[group] += n
  }
  return counts
}

/** Finds a request the user may see, by MongoDB id or by code. Others' requests are reported as not found. */
async function findVisible(user, id) {
  const byId = /^[a-f\d]{24}$/i.test(id) ? { _id: id } : { code: id.toUpperCase() }
  const doc = await Request.findOne({ ...byId, ...scopeFor(user) })
  if (!doc) throw AppError.notFound('This request could not be found.')
  return doc
}

/** GET /api/requests/:id */
export async function getRequest(user, id) {
  const doc = await findVisible(user, id)
  await doc.populate(POPULATE)
  return serialize(doc, user)
}

/** GET /api/requests/barber-slots — every slot of a day with whether it can still be booked. */
export async function barberSlots({ vendorId, date }, now = Date.now()) {
  const vendor = await Vendor.findById(vendorId)
  if (!vendor || vendor.type !== 'barber') throw AppError.notFound('This barbershop could not be found.')
  const all = slotsFor(plain(vendor), date)
  const held = await BarberAppointment.find({ vendorId: vendor._id, slotHeld: true, slot: { $in: all } }, { slot: 1 })
  const taken = new Set(held.map((r) => r.slot.toISOString()))
  return {
    vendorId: String(vendor._id),
    date,
    unavailableReason: vendorUnavailableReason(vendor),
    slots: all.map((slot) => ({ slot, available: !taken.has(slot) && Date.parse(slot) > now })),
  }
}

// ── change ──────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/requests/:id/status — cancel, accept, reject, advance, vendor-cancel.
 * applyAction() decides whether the action is allowed for this role and status.
 * Saved with optimistic concurrency, so two people changing the same request at once cannot both win.
 */
export async function changeStatus(user, id, { action, reason, confirmedAt }, now = Date.now()) {
  const role = ruleRole(user)
  if (!role) throw AppError.forbidden('Administrators can view requests but not change their status.')
  if (action === 'reschedule') throw AppError.badRequest('Use PATCH /api/requests/:id/reschedule to reschedule.')

  const doc = await findVisible(user, id)
  const result = applyAction(plain(doc), action, { role, by: user.name, reason, confirmedAt: confirmedAt ?? '', now })
  if (!result.ok) {
    const fields = result.field ? { [result.field]: result.error } : undefined
    throw AppError.unprocessable(result.error, fields)
  }

  const entry = result.request.history.at(-1)
  doc.status = result.request.status
  doc.history.push(entry)
  if (doc.type === 'laundry' && result.request.confirmedAt) doc.confirmedAt = result.request.confirmedAt
  await doc.save()

  await logActivity(`${doc.code} changed to ${doc.status}`, user.name)
  await doc.populate(POPULATE)
  return serialize(doc, user, now)
}

/** PATCH /api/requests/:id/reschedule — visitor moves a barber appointment; it goes back to Pending. */
export async function reschedule(user, id, { slot }, now = Date.now()) {
  if (user.role !== 'visitor') throw AppError.forbidden('Only the visitor who booked can reschedule.')
  const doc = await findVisible(user, id)
  if (!canReschedule(plain(doc), now)) throw AppError.unprocessable('This appointment can no longer be rescheduled.')

  const vendor = await Vendor.findById(doc.vendorId)
  const unavailable = vendorUnavailableReason(vendor)
  if (unavailable) throw AppError.unprocessable(unavailable)

  const slotISO = toISO(slot)
  const oldISO = doc.slot.toISOString()
  if (slotISO === oldISO) {
    throw AppError.unprocessable('Choose a different time from the current one.', { slot: 'Choose a different time from the current one.' })
  }
  const problem = checkSlot(vendor, slotISO, now)
  if (problem) throw AppError.unprocessable(problem, { slot: problem })

  // One save moves the appointment: the old slot is released and the new one taken together.
  doc.slot = slotISO
  doc.status = 'Pending'
  doc.history.push({ status: 'Pending', at: new Date(now), by: user.name, reason: `Rescheduled from ${fmt(oldISO)} to ${fmt(slotISO)}` })
  await saveHoldingSlot(doc)

  await logActivity(`Appointment ${doc.code} rescheduled`, user.name)
  await doc.populate(POPULATE)
  return serialize(doc, user, now)
}
