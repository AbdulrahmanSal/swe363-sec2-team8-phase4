/**
 * requests — restaurant pickup orders, barber appointments and laundry pickups, in ONE collection.
 * The shared fields live in the base schema; each type adds its own fields through a Mongoose
 * discriminator, with `type` as the discriminator key ('restaurant' | 'barber' | 'laundry').
 *
 * Phase 4 shape (mockData.js):
 *   common:     { id, type, vendorId, visitorId, status, createdAt, history: [{ status, at, by, reason }] }
 *   restaurant: items [{ id, name, price, qty }], total
 *   barber:     serviceId, serviceName, price, slot
 *   laundry:    serviceId, serviceName, pickupLocation, preferredAt, confirmedAt, notes
 *
 * Differences from Phase 4, on purpose:
 *   - `id` is the MongoDB id; the readable number ('ORD-1001') is in `code`.
 *   - restaurant items use `offeringId` instead of `id` for the menu item.
 * Status names keep their display spelling ('Ready for pickup'); the allowed path per type
 * comes from src/utils/requestStatus.js, the same file the front end uses.
 */
import mongoose from 'mongoose'
import { STATUS_SEQUENCE, FINAL_STATUSES } from '../shared/rules.js'
import { toJSON } from './plugins/toJSON.js'

export const REQUEST_TYPES = Object.keys(STATUS_SEQUENCE)
export const REQUEST_PREFIX = { restaurant: 'ORD', barber: 'APT', laundry: 'LAU' }
const ALL_STATUSES = [...new Set([...Object.values(STATUS_SEQUENCE).flat(), ...FINAL_STATUSES])]
/** Barber statuses that keep the time slot reserved (same as isSlotTaken in utils/booking.js). */
export const SLOT_HOLDING_STATUSES = ['Pending', 'Accepted']

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ALL_STATUSES, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: 'System' },
    reason: { type: String, default: '' },
  },
  { _id: false },
)

const requestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    visitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ALL_STATUSES, default: 'Pending' },
    history: { type: [historySchema], default: [] },
  },
  {
    discriminatorKey: 'type',
    timestamps: true,
    // Saving a request that someone else changed since we loaded it fails with a VersionError
    // instead of silently overwriting their change (e.g. vendor accepts while visitor cancels).
    optimisticConcurrency: true,
  },
)

requestSchema.path('status').validate(function (status) {
  const seq = STATUS_SEQUENCE[this.type]
  return !seq || seq.includes(status) || FINAL_STATUSES.includes(status)
}, 'This status does not exist for this request type.')

requestSchema.index({ visitorId: 1, createdAt: -1 })
requestSchema.index({ vendorId: 1, status: 1, createdAt: -1 })
// One live appointment per barber per slot, enforced by the database itself (NFR05):
// `slotHeld` is true only for Pending/Accepted barber appointments, so the unique index ignores
// cancelled, rejected and completed ones and those slots can be booked again.
requestSchema.index({ vendorId: 1, slot: 1 }, { unique: true, partialFilterExpression: { slotHeld: true }, name: 'one_live_booking_per_slot' })

requestSchema.plugin(toJSON, { hide: ['slotHeld'] })

export const Request = mongoose.model('Request', requestSchema)

// ── Restaurant pickup order ─────────────────────────────────────────────────────
const orderItemSchema = new mongoose.Schema(
  {
    offeringId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offering', required: true },
    // Name and price are copied when ordering, so later menu changes do not alter old orders.
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: [1, 'Quantity must be at least 1.'], max: [20, 'Quantity must be 20 or less.'] },
  },
  { _id: false },
)

export const RestaurantOrder = Request.discriminator(
  'restaurant',
  new mongoose.Schema({
    items: {
      type: [orderItemSchema],
      validate: { validator: (items) => items.length > 0, message: 'An order needs at least one item.' },
    },
    total: { type: Number, required: true, min: 0 },
  }),
)

// ── Barber appointment ──────────────────────────────────────────────────────────
const barberSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offering', required: true },
  serviceName: { type: String, required: true },
  price: { type: Number, default: null, min: 0 },
  slot: { type: Date, required: [true, 'Choose an available time slot.'] },
  slotHeld: { type: Boolean, default: true },
})
// Keep slotHeld in step with the status on every save.
barberSchema.pre('validate', function () {
  this.slotHeld = SLOT_HOLDING_STATUSES.includes(this.status)
})

export const BarberAppointment = Request.discriminator('barber', barberSchema)

// ── Laundry pickup ──────────────────────────────────────────────────────────────
export const LaundryPickup = Request.discriminator(
  'laundry',
  new mongoose.Schema({
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offering', required: true },
    serviceName: { type: String, required: true },
    pickupLocation: { type: String, required: [true, 'Enter the pickup location.'], trim: true, maxlength: 120 },
    preferredAt: { type: Date, required: [true, 'Choose a preferred pickup date and time.'] },
    // Set by the vendor when accepting (the real pickup time).
    confirmedAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
  }),
)

export const REQUEST_MODELS = { restaurant: RestaurantOrder, barber: BarberAppointment, laundry: LaundryPickup }
