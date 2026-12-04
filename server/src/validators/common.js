/** Small Zod building blocks shared by every validator file. */
import { z } from 'zod'
import mongoose from 'mongoose'

/** A MongoDB ObjectId as a 24-character hex string. */
export const objectId = (label = 'id') =>
  z.string({ error: `Enter the ${label}.` }).trim().refine((v) => mongoose.isValidObjectId(v) && /^[a-f\d]{24}$/i.test(v), {
    error: `The ${label} is not valid.`,
  })

/** Required trimmed text with a length limit. `label` reads after "Enter": text('your name') → "Enter your name." */
export const text = (label, max = 200) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(1, { error: `Enter ${label}.` })
    .max(max, { error: `Keep ${label} under ${max} characters.` })

/** Optional trimmed text ('' when missing). */
export const optionalText = (label, max = 300) =>
  z.string().trim().max(max, { error: `Keep ${label} under ${max} characters.` }).optional().default('')

/** Full ISO 8601 date-time with a time zone, e.g. 2026-12-06T11:00:00.000Z (what Phase 4 stores). */
export const isoDateTime = (label = 'date and time') =>
  z.iso.datetime({ offset: true, error: `Choose a valid ${label}.` })

/** :id route parameter. */
export const idParams = z.object({ id: objectId() })
