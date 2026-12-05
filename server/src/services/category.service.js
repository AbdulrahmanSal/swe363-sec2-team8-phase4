/**
 * Directory categories for the administrator (S19, ADM03).
 * Names are unique ignoring case ("Stores" = "stores"), like validateCategory() in Phase 4;
 * the unique index on Category.name uses the same rule, so two saves at the same moment cannot both win.
 * Every function returns plain JSON or throws an AppError.
 */
import { Category, Vendor, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'

/** Case-insensitive comparison, the same collation as the unique index on Category.name. */
const CASE_INSENSITIVE = { locale: 'en', strength: 2 }
const DUPLICATE = 'A category with this name already exists.'

const duplicate = () => AppError.conflict(DUPLICATE, { name: DUPLICATE })

async function checkUnique(name, exceptId) {
  const filter = exceptId ? { name, _id: { $ne: exceptId } } : { name }
  if (await Category.exists(filter).collation(CASE_INSENSITIVE)) throw duplicate()
}

/** Saves, turning a unique index violation (a duplicate saved at the same moment) into the same 409. */
async function save(category) {
  try {
    return await category.save()
  } catch (err) {
    if (err?.code === 11000) throw duplicate()
    throw err
  }
}

async function findCategory(id) {
  const category = await Category.findById(id)
  if (!category) throw AppError.notFound('This category could not be found.')
  return category
}

const countVendors = (categoryId) => Vendor.countDocuments({ categoryId })

/** GET /api/admin/categories — every category by name, with how many vendors use it. */
export async function listCategories() {
  const [categories, counts] = await Promise.all([
    Category.find().collation(CASE_INSENSITIVE).sort({ name: 1 }),
    Vendor.aggregate([{ $group: { _id: '$categoryId', n: { $sum: 1 } } }]),
  ])
  const byId = new Map(counts.map(({ _id, n }) => [String(_id), n]))
  return categories.map((c) => ({ id: String(c._id), name: c.name, vendorCount: byId.get(String(c._id)) ?? 0 }))
}

/** POST /api/admin/categories */
export async function createCategory(user, { name }) {
  await checkUnique(name)
  const category = await save(new Category({ name }))
  await logActivity(`Category added: ${name}`, user.name)
  return { id: String(category._id), name: category.name, vendorCount: 0 }
}

/** PATCH /api/admin/categories/:id — vendors point at the id, so a rename shows everywhere at once. */
export async function renameCategory(user, id, { name }) {
  const category = await findCategory(id)
  await checkUnique(name, category._id)
  const oldName = category.name
  category.name = name
  await save(category)
  if (oldName !== name) await logActivity(`Category renamed: ${oldName} → ${name}`, user.name)
  return { id: String(category._id), name: category.name, vendorCount: await countVendors(category._id) }
}

/** DELETE /api/admin/categories/:id — refused (422) while any vendor, of any account status, uses it. */
export async function removeCategory(user, id) {
  const category = await findCategory(id)
  const inUse = await countVendors(category._id)
  if (inUse) {
    throw AppError.unprocessable(
      `${category.name} cannot be removed while ${inUse} ${inUse === 1 ? 'vendor uses' : 'vendors use'} it. Move those vendors to another category first.`,
    )
  }
  await category.deleteOne()
  await logActivity(`Category removed: ${category.name}`, user.name)
}
