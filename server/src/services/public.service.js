import { Category } from '../models/index.js'

const nameCollation = { locale: 'en', strength: 2 }

export async function listCategories() {
  const categories = await Category.find().sort({ name: 1, _id: 1 }).collation(nameCollation)
  return categories.map(({ id, name }) => ({ id, name }))
}
