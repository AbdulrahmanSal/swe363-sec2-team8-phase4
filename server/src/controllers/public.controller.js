import * as publicContent from '../services/public.service.js'

export async function categories(req, res) {
  res.json({ categories: await publicContent.listCategories() })
}

export async function vendors(req, res) {
  res.json({ vendors: await publicContent.listVendors(req.valid.query) })
}

export async function vendor(req, res) {
  res.json(await publicContent.getVendor(req.valid.params.id))
}

export async function feed(req, res) {
  res.json({ items: await publicContent.listFeed(req.valid.query) })
}
