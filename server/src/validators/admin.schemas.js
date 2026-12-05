/** Ibrahim's admin API allowlists. Never accept role, passwordHash or arbitrary updates. */
import { z } from 'zod'
import { objectId, text, optionalText, isoDateTime } from './common.js'
import { DAYS, passwordProblem } from '../shared/rules.js'

const search = z.string().trim().max(100).optional().default('')
export const activityQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) }).strict()
export const vendorQuery = z.object({ search, status: z.enum(['pending', 'active', 'suspended', 'archived']).optional() }).strict()
export const visitorQuery = z.object({ search }).strict()
export const eventQuery = z.object({ status: z.enum(['pending', 'approved', 'rejected']).optional() }).strict()
export const offerQuery = z.object({ vendorId: objectId('vendor').optional(), state: z.enum(['scheduled', 'active', 'expired', 'removed']).optional() }).strict()
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM.')
const hours = z.array(z.object({ day: z.enum(DAYS), open: hhmm, close: hhmm, closed: z.boolean() }).strict()
  .refine(h => h.closed || h.close > h.open, { path: ['close'], message: 'Closing time must be after opening time.' }))
  .length(7).refine(h => h.every((day, i) => day.day === DAYS[i]), 'List each day once, Sunday first.')
const vendorFields = {
  name: text('the business name', 80), type: z.enum(['restaurant', 'barber', 'laundry', 'store']),
  categoryId: objectId('category'), description: z.string().trim().max(500).optional(),
  location: text('the location', 120), email: z.union([z.literal(''), z.email()]).optional(),
  phone: z.string().trim().regex(/^$|^05\d{8}$/, 'Use 05 followed by 8 digits.').optional(),
  weeklyHours: hours,
}
const password = z.string().max(72).superRefine((v, ctx) => {
  const problem = passwordProblem(v)
  if (problem) ctx.addIssue({ code: 'custom', message: problem })
  // bcrypt's limit is bytes, not JavaScript characters.
  if (Buffer.byteLength(v, 'utf8') > 72) ctx.addIssue({ code: 'custom', message: 'Use at most 72 UTF-8 bytes.' })
})
export const createVendor = z.object({ ...vendorFields, representative: text('the representative name', 80), loginEmail: z.string().trim().toLowerCase().pipe(z.email()), password }).strict()
export const editVendor = z.object({ ...vendorFields, representative: text('the representative name', 80) }).partial().strict()
  .refine(v => Object.keys(v).length > 0, 'Provide at least one change.')
export const vendorStatus = z.object({ action: z.enum(['approve', 'suspend', 'reactivate', 'archive']) }).strict()
export const announcement = z.object({ title: text('the title', 100), message: text('the message', 1000), publishAt: isoDateTime('publication time') }).strict()
export const editAnnouncement = announcement.partial().refine(v => Object.keys(v).length > 0, 'Provide at least one change.')
export const match = z.object({ teamA: text('the first team', 60), teamB: text('the second team', 60), matchAt: isoDateTime('match time'), location: text('the location', 120), publishAt: isoDateTime('publication time') }).strict()
export const editMatch = match.partial().refine(v => Object.keys(v).length > 0, 'Provide at least one change.')
export const club = z.object({ club: text('the club name', 100) }).strict()
export const editEvent = z.object({ title: text('the title', 100), description: text('the description', 1000), location: text('the location', 120), startAt: isoDateTime('start time'), endAt: isoDateTime('end time') }).partial().strict()
  .refine(v => Object.keys(v).length > 0, 'Provide at least one change.')
export const reviewEvent = z.object({ decision: z.enum(['approve', 'reject']), reason: optionalText('the reason', 500) }).strict()
  .refine(v => v.decision !== 'reject' || Boolean(v.reason), { path: ['reason'], message: 'Enter a rejection reason.' })
export const removeOffer = z.object({ reason: text('the removal reason', 500) }).strict()
