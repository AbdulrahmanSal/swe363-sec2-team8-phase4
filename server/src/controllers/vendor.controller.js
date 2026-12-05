/** /api/vendor — thin HTTP layer; the logic is in services/vendor.service.js. */
import * as service from '../services/vendor.service.js'

export async function getProfile(req, res) {
  res.json({ vendor: await service.getProfile(req.vendor) })
}

export async function updateProfile(req, res) {
  res.json({ vendor: await service.updateProfile(req.user, req.vendor, req.valid.body) })
}

export async function setStatus(req, res) {
  res.json({ vendor: await service.setOpen(req.user, req.vendor, req.valid.body) })
}

export async function dashboard(req, res) {
  res.json(await service.getDashboard(req.user, req.vendor))
}

export async function listOfferings(req, res) {
  res.json({ offerings: await service.listOfferings(req.vendor) })
}

export async function createOffering(req, res) {
  res.status(201).json({ offering: await service.createOffering(req.user, req.vendor, req.valid.body) })
}

export async function updateOffering(req, res) {
  res.json({ offering: await service.updateOffering(req.user, req.vendor, req.valid.params.id, req.valid.body) })
}

export async function removeOffering(req, res) {
  res.json({ offering: await service.removeOffering(req.user, req.vendor, req.valid.params.id) })
}

export async function listOffers(req, res) {
  res.json({ offers: await service.listOffers(req.vendor) })
}

export async function createOffer(req, res) {
  res.status(201).json({ offer: await service.createOffer(req.user, req.vendor, req.valid.body) })
}

export async function updateOffer(req, res) {
  res.json({ offer: await service.updateOffer(req.user, req.vendor, req.valid.params.id, req.valid.body) })
}

export async function removeOffer(req, res) {
  res.json({ offer: await service.removeOffer(req.user, req.vendor, req.valid.params.id) })
}
