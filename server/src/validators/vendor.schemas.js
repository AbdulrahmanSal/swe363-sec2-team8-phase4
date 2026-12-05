/**
 * Request bodies for /api/vendor (the vendor workspace, S12–S16).
 * Same fields, limits and messages as the Phase 4 forms in src/pages/vendor/vendorUtils.js,
 * so the API and the screens show the same text.
 */
import { z } from 'zod'
import { DAYS } from '../shared/rules.js'

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

/** Required trimmed text with the Phase 4 "... is required." message. */
const required = (message, max, label) =>
  z
    .string({ error: message })
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Keep the ${label} under ${max} characters.` })

/** A field only an administrator may change: any value sent here is refused. */
const adminOnly = (message) => z.undefined({ error: message }).optional()

// ── S13 business profile (VEN02, VEN03) ─────────────────────────────────────────

const dayHours = z.object({
  day: z.enum(DAYS, { error: 'Use a day name from Sunday to Saturday.' }),
  open: z.string().regex(HHMM, { error: 'Use HH:MM for opening time.' }),
  close: z.string().regex(HHMM, { error: 'Use HH:MM for closing time.' }),
  closed: z.boolean({ error: 'Closed must be true or false.' }).default(false),
})

const profileFields = {
  name: required('Business name is required.', 80, 'business name'),
  description: required('Description is required.', 500, 'description'),
  location: required('Written location is required.', 120, 'location'),
  email: z
    .string({ error: 'Contact email is required.' })
    .trim()
    .toLowerCase()
    .min(1, { error: 'Contact email is required.' })
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { error: 'Enter a valid contact email.' }),
  // Optional, like Phase 4: '' clears it. Spaces are removed before the check ("050 000 0012").
  phone: z
    .string({ error: 'Enter a valid phone number, for example 0500000012.' })
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^$|^05\d{8}$/, { error: 'Enter a valid phone number, for example 0500000012.' })),
  weeklyHours: z.array(dayHours, { error: 'Send the opening hours for all 7 days.' }).length(7, {
    error: 'Send the opening hours for all 7 days, starting with Sunday.',
  }),
}

/**
 * PATCH /api/vendor/profile — any of the profile fields, at least one.
 * Hours problems use the key `hours-<index>`, the same key the S13 form shows beside that day.
 */
export const updateProfileSchema = z
  .object({
    ...profileFields,
    categoryId: adminOnly('Only an administrator can change the business category.'),
    accountStatus: adminOnly('Only an administrator can change the account status.'),
  })
  .partial()
  .superRefine((body, ctx) => {
    if (!Object.values(body).some((v) => v !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'Change at least one field.' })
    }
    body.weeklyHours?.forEach((h, i) => {
      if (h.day !== DAYS[i]) {
        ctx.addIssue({ code: 'custom', path: [`hours-${i}`], message: `Row ${i + 1} must be ${DAYS[i]} (Sunday first).` })
      } else if (!h.closed && h.close <= h.open) {
        ctx.addIssue({ code: 'custom', path: [`hours-${i}`], message: `${DAYS[i]}: closing time must be after opening time.` })
      }
    })
  })

/** PATCH /api/vendor/status — the S12 open/closed switch. */
export const statusSchema = z.object({
  isOpen: z.boolean({ error: 'Send isOpen as true (open) or false (closed).' }),
})

/** Body with at least one field set (for PATCH). */
const notEmpty = (body) => Object.values(body).some((v) => v !== undefined)

// ── S14 offerings (VEN04) ───────────────────────────────────────────────────────

/** A price in SAR, rounded to halalas. null = "price on request" (laundry and stores only; checked in the service). */
const price = z
  .number({ error: 'Enter a price of 0 or more.' })
  .min(0, { error: 'Enter a price of 0 or more.' })
  .max(100000, { error: 'The price is too high.' })
  .transform((n) => Math.round(n * 100) / 100)
  .nullable()

const offeringFields = {
  name: required('Offering name is required.', 80, 'name'),
  description: required('Description is required.', 300, 'description'),
  price,
  available: z.boolean({ error: 'Available must be true or false.' }),
}

/** POST /api/vendor/offerings — price may be left out (null), available defaults to true. */
export const createOfferingSchema = z.object({
  ...offeringFields,
  price: price.optional().default(null),
  available: offeringFields.available.optional().default(true),
})

/** PATCH /api/vendor/offerings/:id — any field, at least one. `{ "available": false }` is the S14 toggle. */
export const updateOfferingSchema = z.object(offeringFields).partial().refine(notEmpty, { error: 'Change at least one field.' })

// ── S16 offers (VEN06) ──────────────────────────────────────────────────────────
// The rules that need "now" or both dates (end after start, end in the future) are checked in
// services/vendor.service.js, because an edit may send only one of the dates.

const dateTime = (message) => z.iso.datetime({ offset: true, error: message })

const offerFields = {
  title: required('Offer title is required.', 100, 'title'),
  description: required('Description is required.', 500, 'description'),
  startAt: dateTime('Choose a start date and time.'),
  endAt: dateTime('Choose an end date and time.'),
}

/** POST /api/vendor/offers — every field required. */
export const createOfferSchema = z.object(offerFields)

/** PATCH /api/vendor/offers/:id — any field, at least one. */
export const updateOfferSchema = z.object(offerFields).partial().refine(notEmpty, { error: 'Change at least one field.' })
