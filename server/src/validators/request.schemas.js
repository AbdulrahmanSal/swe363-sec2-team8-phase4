/** Request bodies and queries for /api/requests (VIS04–VIS06, VIS07, VEN05). */
import { z } from 'zod'
import { STATUS_SEQUENCE, FINAL_STATUSES } from '../shared/rules.js'
import { objectId, isoDateTime, text, optionalText } from './common.js'

const REQUEST_TYPES = Object.keys(STATUS_SEQUENCE)
const ALL_STATUSES = [...new Set([...Object.values(STATUS_SEQUENCE).flat(), ...FINAL_STATUSES])]

const vendorId = objectId('business id')
const serviceId = objectId('service id')

/** VIS04 restaurant order. Same item rules as the Phase 4 cart (1–20 of each item). */
export const createOrderSchema = z.object({
  vendorId,
  items: z
    .array(
      z.object({
        offeringId: objectId('menu item id'),
        qty: z
          .number({ error: 'Choose a quantity.' })
          .int({ error: 'Choose a whole number.' })
          .min(1, { error: 'Choose a quantity from 1 to 20.' })
          .max(20, { error: 'Choose a quantity from 1 to 20.' }),
      }),
      { error: 'Add at least one item.' },
    )
    .min(1, { error: 'Your cart is empty. Add at least one item.' })
    .max(50, { error: 'An order can have at most 50 different items.' })
    .refine((items) => new Set(items.map((i) => i.offeringId)).size === items.length, {
      error: 'Each menu item can appear only once; change its quantity instead.',
    }),
})

/** VIS05 barber appointment. `slot` is the ISO start of a 30-minute slot from GET /barber-slots. */
export const createAppointmentSchema = z.object({
  vendorId,
  serviceId,
  slot: isoDateTime('appointment date and time'),
})

/** VIS06 laundry pickup. */
export const createLaundrySchema = z.object({
  vendorId,
  serviceId,
  pickupLocation: text('the pickup location, for example a building and entrance', 120),
  preferredAt: isoDateTime('preferred pickup date and time'),
  notes: optionalText('notes', 300),
})

export const rescheduleSchema = z.object({
  slot: isoDateTime('appointment date and time'),
})

/** Status change. The allowed actions are the ones from getActions() in src/utils/requestStatus.js. */
export const changeStatusSchema = z.object({
  action: z.enum(['cancel', 'reschedule', 'accept', 'reject', 'advance', 'vendor-cancel'], {
    error: 'Choose a valid action: cancel, accept, reject, advance or vendor-cancel.',
  }),
  reason: z.string().trim().max(300, { error: 'Keep the reason under 300 characters.' }).optional().default(''),
  confirmedAt: isoDateTime('confirmed pickup time').optional(),
})

/** :id can be the MongoDB id or the readable code (ORD-1001). */
export const requestIdParams = z.object({
  id: z
    .string()
    .trim()
    .regex(/^([a-f\d]{24}|(ORD|APT|LAU)-\d+)$/i, { error: 'The request id is not valid.' }),
})

export const listQuerySchema = z.object({
  type: z.enum(REQUEST_TYPES, { error: 'Type must be restaurant, barber or laundry.' }).optional(),
  status: z.enum(ALL_STATUSES, { error: 'Unknown status.' }).optional(),
  group: z.enum(['pending', 'active', 'completed', 'closed'], { error: 'Group must be pending, active, completed or closed.' }).optional(),
  vendorId: objectId('business id').optional(), // admins only
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100, { error: 'Limit must be 100 or less.' }).default(20),
})

export const slotsQuerySchema = z.object({
  vendorId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Use the date format YYYY-MM-DD.' }),
})
