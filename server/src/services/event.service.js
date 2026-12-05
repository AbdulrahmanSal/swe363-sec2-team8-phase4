/**
 * Club event submissions by club representatives (VIS08, screen S11).
 * Ported from submitClubEvent() in src/data/clubService.js to MongoDB.
 *
 * Flow: a club representative submits → status 'pending' → an administrator approves or rejects it
 * (Ibrahim's /api/admin/events). Approved events appear in the public feed (Mohammed's /api/feed).
 * While an event is still pending, its representative may edit or withdraw it.
 *
 * Every function takes the logged-in user and validated input, and returns plain JSON or throws an AppError.
 */
import { Event, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'

const toISO = (value) => new Date(value).toISOString()

/** Same time rules and messages as the Phase 4 form. Returns { field: message } (empty when fine). */
function timeProblems(startAt, endAt, now) {
  const fields = {}
  if (!(Date.parse(startAt) > now)) fields.startAt = 'The event must start in the future.'
  if (!(Date.parse(endAt) > Date.parse(startAt))) fields.endAt = 'The end time must be after the start time.'
  return fields
}

function throwIfProblems(fields) {
  if (Object.keys(fields).length) throw AppError.badRequest('Some fields are missing or not valid.', fields)
}

/** POST /api/events — the club comes from the account, never from the request body. */
export async function submitEvent(user, { title, description, location, startAt, endAt }, now = Date.now()) {
  throwIfProblems(timeProblems(startAt, endAt, now))

  const event = await Event.create({
    club: user.club,
    submittedBy: user._id,
    title,
    description,
    location,
    startAt: toISO(startAt),
    endAt: toISO(endAt),
    status: 'pending',
    rejectReason: '',
  })
  await logActivity(`${user.club} submitted "${event.title}" for review`, user.name)
  return event.toJSON()
}

/**
 * GET /api/events/mine — everything this user submitted, newest first, with status and rejection reason.
 * Works even after an administrator removes the club permission: earlier submissions stay visible.
 */
export async function listMyEvents(user) {
  const events = await Event.find({ submittedBy: user._id }).sort({ createdAt: -1, _id: -1 })
  return events.map((e) => e.toJSON())
}

/** Loads one of the user's own events. Someone else's event is reported as not found. */
async function findOwn(user, id) {
  const event = await Event.findOne({ _id: id, submittedBy: user._id })
  if (!event) throw AppError.notFound('This event could not be found.')
  return event
}

const ALREADY_REVIEWED = 'This event has already been reviewed, so it can no longer be changed.'

/** PATCH /api/events/:id — edit a pending event. The admin may review it at the same moment, so the
 *  update only applies if the event is STILL pending when it is written. */
export async function updateEvent(user, id, changes, now = Date.now()) {
  const event = await findOwn(user, id)
  if (event.status !== 'pending') throw AppError.unprocessable(ALREADY_REVIEWED)

  const startAt = changes.startAt ?? event.startAt.toISOString()
  const endAt = changes.endAt ?? event.endAt.toISOString()
  throwIfProblems(timeProblems(startAt, endAt, now))

  const update = { ...changes }
  if (changes.startAt) update.startAt = toISO(changes.startAt)
  if (changes.endAt) update.endAt = toISO(changes.endAt)

  const updated = await Event.findOneAndUpdate(
    { _id: event._id, submittedBy: user._id, status: 'pending' },
    { $set: update },
    { returnDocument: 'after' },
  )
  if (!updated) throw AppError.unprocessable(ALREADY_REVIEWED)
  await logActivity(`${updated.club} edited "${updated.title}" before review`, user.name)
  return updated.toJSON()
}

/** DELETE /api/events/:id — withdraw a pending event (it was never public, so it is deleted). */
export async function withdrawEvent(user, id) {
  const event = await findOwn(user, id)
  const { deletedCount } = await Event.deleteOne({ _id: event._id, submittedBy: user._id, status: 'pending' })
  if (!deletedCount) throw AppError.unprocessable('This event has already been reviewed, so it can no longer be withdrawn.')
  await logActivity(`${event.club} withdrew "${event.title}"`, user.name)
}
