/** /api/admin/categories — thin HTTP layer; the logic is in services/category.service.js. */
import * as service from '../services/category.service.js'

export async function list(req, res) {
  res.json({ categories: await service.listCategories() })
}

export async function create(req, res) {
  res.status(201).json({ category: await service.createCategory(req.user, req.valid.body) })
}

export async function rename(req, res) {
  res.json({ category: await service.renameCategory(req.user, req.valid.params.id, req.valid.body) })
}

export async function remove(req, res) {
  await service.removeCategory(req.user, req.valid.params.id)
  res.status(204).end()
}
