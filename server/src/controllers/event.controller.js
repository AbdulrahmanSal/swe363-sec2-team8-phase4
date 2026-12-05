/** /api/events — thin HTTP layer; the logic is in services/event.service.js. */
import * as service from '../services/event.service.js'

export async function submit(req, res) {
  res.status(201).json({ event: await service.submitEvent(req.user, req.valid.body) })
}

export async function mine(req, res) {
  res.json({ events: await service.listMyEvents(req.user) })
}

export async function update(req, res) {
  res.json({ event: await service.updateEvent(req.user, req.valid.params.id, req.valid.body) })
}

export async function withdraw(req, res) {
  await service.withdrawEvent(req.user, req.valid.params.id)
  res.status(204).end()
}
