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
