import * as publicContent from '../services/public.service.js'

export async function categories(req, res) {
  res.json({ categories: await publicContent.listCategories() })
}
