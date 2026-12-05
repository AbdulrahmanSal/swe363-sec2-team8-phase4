/**
 * Request bodies for /api/events (VIS08 club event submissions).
 * Same fields, limits and messages as the Phase 4 form in src/data/clubService.js.
 * The time rules that depend on "now" (start in the future, end after start) are checked
 * in services/event.service.js, because an edit only sends the fields that change.
 */
import { z } from 'zod'
import { text } from './common.js'

/** ISO date-time; a missing value gets the Phase 4 "Choose the ..." message. */
const dateTime = (label) =>
  z.iso.datetime({
    offset: true,
    error: (issue) => (issue.input === undefined ? `Choose the ${label}.` : `Choose a valid ${label}.`),
  })

const fields = {
  title: text('the event title', 100),
  description: z
    .string({ error: 'Describe the event.' })
    .trim()
    .min(1, { error: 'Describe the event.' })
    .max(1000, { error: 'Keep the description under 1000 characters.' }),
  location: text('where in the mall the event takes place', 120),
  startAt: dateTime('start date and time'),
  endAt: dateTime('end date and time'),
}

/** POST /api/events — every field required. `club` is never accepted: it comes from the account. */
export const createEventSchema = z.object(fields)

/** PATCH /api/events/:id — any of the fields, at least one. */
export const updateEventSchema = z
  .object(fields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, { error: 'Change at least one field.' })
