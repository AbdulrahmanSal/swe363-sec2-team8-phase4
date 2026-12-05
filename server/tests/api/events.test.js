// /api/events against a real (in-memory) MongoDB with the Phase 4 demo data.
// Demo events (all by Sara Al Ali, club@demo.test, Computing Club):
// e1 'Web development meetup' approved, e2 'Project showcase' pending, e3 'Late night workshop' rejected.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { Event, User, Activity } from '../../src/models/index.js'
import { riyadhDate, riyadhISO } from '../../src/shared/rules.js'

let club, visitor, vendor, admin
const eventId = {}

/** ISO time `days` from today at Riyadh time `hhmm`. */
const at = (days, hhmm) => riyadhISO(riyadhDate(days), hhmm)
const body = () => ({
  title: '  Hackathon kickoff ',
  description: 'Team formation and talks for the spring hackathon.',
  location: 'Central mall area',
  startAt: at(4, '18:00'),
  endAt: at(4, '20:00'),
})

beforeAll(connectTestDB)
afterAll(closeTestDB)

beforeEach(async () => {
  await resetData()
  ;[club, visitor, vendor, admin] = await Promise.all(
    ['club@demo.test', 'visitor@demo.test', 'v1@demo.test', 'admin@demo.test'].map((e) => login(e)),
  )
  for (const title of ['Web development meetup', 'Project showcase', 'Late night workshop']) {
    eventId[title] = String((await Event.findOne({ title }))._id)
  }
})

describe('POST /api/events', () => {
  it("creates a pending event for the representative's own club", async () => {
    const res = await api().post('/api/events').set(club.auth).send({ ...body(), club: 'Other Club', status: 'approved' })
    expect(res.status).toBe(201)
    expect(res.body.event).toMatchObject({
      club: 'Computing Club',
      submittedBy: club.user.id,
      title: 'Hackathon kickoff',
      status: 'pending',
      rejectReason: '',
      startAt: at(4, '18:00'),
    })
    expect(await Activity.exists({ text: 'Computing Club submitted "Hackathon kickoff" for review' })).toBeTruthy()
  })

  it('needs club representative permission', async () => {
    const asVisitor = await api().post('/api/events').set(visitor.auth).send(body())
    const asVendor = await api().post('/api/events').set(vendor.auth).send(body())
    const asGuest = await api().post('/api/events').send(body())
    expect(asVisitor.status).toBe(403)
    expect(asVisitor.body.error.message).toMatch(/club representative permission/)
    expect(asVendor.status).toBe(403)
    expect(asGuest.status).toBe(401)
  })

  it('returns the Phase 4 field messages for missing fields', async () => {
    const res = await api().post('/api/events').set(club.auth).send({ title: ' ', description: '', startAt: 'tomorrow' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      title: 'Enter the event title.',
      description: 'Describe the event.',
      location: 'Enter where in the mall the event takes place.',
      startAt: 'Choose a valid start date and time.',
      endAt: 'Choose the end date and time.',
    })
  })

  it('needs a future start and an end after the start', async () => {
    const res = await api()
      .post('/api/events')
      .set(club.auth)
      .send({ ...body(), startAt: at(-1, '18:00'), endAt: at(-1, '17:00') })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({
      startAt: 'The event must start in the future.',
      endAt: 'The end time must be after the start time.',
    })
  })
})

describe('GET /api/events/mine', () => {
  it("lists only the user's own submissions with status and reason", async () => {
    await api().post('/api/events').set(club.auth).send(body())
    const res = await api().get('/api/events/mine').set(club.auth)
    expect(res.status).toBe(200)
    expect(res.body.events[0].title).toBe('Hackathon kickoff')
    expect(res.body.events).toHaveLength(4)
    expect(res.body.events.find((e) => e.status === 'rejected').rejectReason).toBe('Please choose a time within mall opening hours.')
    expect((await api().get('/api/events/mine').set(visitor.auth)).body.events).toEqual([])
  })

  it('still shows earlier submissions after the club permission is removed', async () => {
    await User.updateOne({ email: 'club@demo.test' }, { club: '' })
    const res = await api().get('/api/events/mine').set(club.auth)
    expect(res.status).toBe(200)
    expect(res.body.events).toHaveLength(3)
  })

  it('is for visitor accounts', async () => {
    expect((await api().get('/api/events/mine').set(admin.auth)).status).toBe(403)
  })
})

describe('PATCH /api/events/:id', () => {
  it('edits a pending event and keeps it pending', async () => {
    const res = await api()
      .patch(`/api/events/${eventId['Project showcase']}`)
      .set(club.auth)
      .send({ location: 'Food court stage', endAt: at(5, '21:00') })
    expect(res.status).toBe(200)
    expect(res.body.event).toMatchObject({ location: 'Food court stage', endAt: at(5, '21:00'), status: 'pending', title: 'Project showcase' })
  })

  it('checks the times against the values that stay the same', async () => {
    const res = await api().patch(`/api/events/${eventId['Project showcase']}`).set(club.auth).send({ endAt: at(5, '17:00') })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ endAt: 'The end time must be after the start time.' })
  })

  it('refuses reviewed events, empty edits and other people', async () => {
    const approved = await api().patch(`/api/events/${eventId['Web development meetup']}`).set(club.auth).send({ title: 'New' })
    const empty = await api().patch(`/api/events/${eventId['Project showcase']}`).set(club.auth).send({})
    expect(approved.status).toBe(422)
    expect(empty.status).toBe(400)
    expect(empty.body.error.fields.form).toBe('Change at least one field.')

    await User.updateOne({ email: 'visitor@demo.test' }, { club: 'Chess Club' })
    const other = await api().patch(`/api/events/${eventId['Project showcase']}`).set(visitor.auth).send({ title: 'Mine now' })
    expect(other.status).toBe(404)
  })

  it('loses cleanly to an admin review that happens first', async () => {
    await Event.updateOne({ _id: eventId['Project showcase'] }, { status: 'approved' })
    const res = await api().patch(`/api/events/${eventId['Project showcase']}`).set(club.auth).send({ title: 'Late change' })
    expect(res.status).toBe(422)
    expect((await Event.findById(eventId['Project showcase'])).title).toBe('Project showcase')
  })

  it('rejects malformed ids', async () => {
    expect((await api().patch('/api/events/e2').set(club.auth).send({ title: 'X' })).status).toBe(400)
  })
})

describe('DELETE /api/events/:id', () => {
  it('withdraws a pending event', async () => {
    const res = await api().delete(`/api/events/${eventId['Project showcase']}`).set(club.auth)
    expect(res.status).toBe(204)
    expect(await Event.exists({ _id: eventId['Project showcase'] })).toBeNull()
    expect(await Activity.exists({ text: 'Computing Club withdrew "Project showcase"' })).toBeTruthy()
  })

  it('keeps reviewed events and other people\'s events', async () => {
    expect((await api().delete(`/api/events/${eventId['Late night workshop']}`).set(club.auth)).status).toBe(422)
    expect((await api().delete(`/api/events/${eventId['Project showcase']}`).set(visitor.auth)).status).toBe(404)
    expect(await Event.countDocuments()).toBe(3)
  })
})
