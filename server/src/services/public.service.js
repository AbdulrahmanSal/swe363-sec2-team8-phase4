import { Category, Offer, Offering, Vendor } from '../models/index.js'
import { AppError } from '../utils/AppError.js'

const nameCollation = { locale: 'en', strength: 2 }

export async function listCategories() {
  const categories = await Category.find().sort({ name: 1, _id: 1 }).collation(nameCollation)
  return categories.map(({ id, name }) => ({ id, name }))
}


function serializeVendor(document) {
  const vendor = document.toJSON()
  vendor.categoryName = vendor.categoryId?.name ?? ''
  vendor.categoryId = vendor.categoryId?.id ?? null
  return vendor
}

function activeOffers(now) {
  return { removed: { $ne: true }, startAt: { $lte: now }, endAt: { $gt: now } }
}

export async function listVendors({ search, categoryId, type }) {
  const filter = { accountStatus: 'active' }
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  if (categoryId) filter.categoryId = categoryId
  if (type) filter.type = type

  const vendors = await Vendor.find(filter)
    .sort({ name: 1, _id: 1 })
    .collation(nameCollation)
    .populate('categoryId', 'name')
  return vendors.map(serializeVendor)
}

export async function getVendor(id) {
  const vendor = await Vendor.findOne({ _id: id, accountStatus: 'active' }).populate('categoryId', 'name')
  if (!vendor) throw AppError.notFound('This business could not be found.')

  const [offerings, offers] = await Promise.all([
    Offering.find({ vendorId: id, removed: { $ne: true } }).sort({ name: 1, _id: 1 }).collation(nameCollation),
    Offer.find({ vendorId: id, ...activeOffers(new Date()) }).sort({ startAt: -1, _id: -1 }),
  ])
  return { vendor: serializeVendor(vendor), offerings, offers }
}
