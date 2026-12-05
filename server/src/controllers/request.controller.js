/** /api/requests — thin HTTP layer; the logic is in services/request.service.js. */
import * as service from '../services/request.service.js'

export async function createOrder(req, res) {
  res.status(201).json({ request: await service.createOrder(req.user, req.valid.body) })
}

export async function createAppointment(req, res) {
  res.status(201).json({ request: await service.createAppointment(req.user, req.valid.body) })
}

export async function createLaundry(req, res) {
  res.status(201).json({ request: await service.createLaundry(req.user, req.valid.body) })
}

export async function list(req, res) {
  res.json(await service.listRequests(req.user, req.valid.query))
}

export async function getOne(req, res) {
  res.json({ request: await service.getRequest(req.user, req.valid.params.id) })
}

export async function barberSlots(req, res) {
  res.json(await service.barberSlots(req.valid.query))
}

export async function changeStatus(req, res) {
  res.json({ request: await service.changeStatus(req.user, req.valid.params.id, req.valid.body) })
}

export async function reschedule(req, res) {
  res.json({ request: await service.reschedule(req.user, req.valid.params.id, req.valid.body) })
}
