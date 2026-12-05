/** Admin business rules. Routes enforce the admin role before calling this service. */
import { Activity, User, Vendor, Category, Request, Announcement, Match, Event, Offer, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'

const json = doc => doc.toJSON()
const escaped = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const audit = (actor, text) => logActivity(text, actor.name)
async function find(Model, id) {
  const doc = await Model.findById(id)
  if (!doc) throw AppError.notFound(`${Model.modelName} not found.`)
  return doc
}
export const publicationState = (item, now = Date.now()) => item.removed ? 'Removed' : +new Date(item.publishAt) <= now ? 'Published' : 'Scheduled'
export const offerState = (item, now = Date.now()) => item.removed ? 'removed' : +new Date(item.startAt) > now ? 'scheduled' : +new Date(item.endAt) <= now ? 'expired' : 'active'
export const activity = (limit = 20) => Activity.find().sort({ at: -1, _id: -1 }).limit(limit)

export async function dashboard() {
  const [vendors, pendingEvents, groups, latest] = await Promise.all([
    Vendor.aggregate([{ $group: { _id: '$accountStatus', count: { $sum: 1 } } }]),
    Event.countDocuments({ status: 'pending' }),
    Request.aggregate([{ $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]), activity(10),
  ])
  const vendorCounts = Object.fromEntries(['pending', 'active', 'suspended', 'archived'].map(s => [s, vendors.find(v => v._id === s)?.count ?? 0]))
  const byType = Object.fromEntries(['restaurant', 'barber', 'laundry'].map(t => [t, 0]))
  const byStatus = {}, byTypeAndStatus = {}
  for (const { _id: { type, status }, count } of groups) {
    byType[type] = (byType[type] ?? 0) + count
    byStatus[status] = (byStatus[status] ?? 0) + count
    byTypeAndStatus[type] ??= {}
    byTypeAndStatus[type][status] = count
  }
  return { vendorCounts, pendingEvents, requests: { total: Object.values(byType).reduce((a, b) => a + b, 0), byType, byStatus, byTypeAndStatus }, activity: latest }
}

export async function vendors({ search = '', status } = {}) {
  const filter = { ...(status && { accountStatus: status }), ...(search && { name: { $regex: escaped(search), $options: 'i' } }) }
  const list = await Vendor.find(filter).sort({ name: 1, _id: 1 })
  const [categories, representatives] = await Promise.all([
    Category.find(), User.find({ role: 'vendor', vendorId: { $in: list.map(v => v._id) } }).select('name email vendorId role'),
  ])
  return { vendors: list.map(v => ({ ...json(v), categoryName: categories.find(c => c._id.equals(v.categoryId))?.name ?? '', representative: representatives.find(u => u.vendorId.equals(v._id))?.toJSON() ?? null })), categories: categories.map(json).sort((a, b) => a.name.localeCompare(b.name)) }
}
async function categoryExists(id) {
  if (!(await Category.exists({ _id: id }))) throw AppError.badRequest('Choose an existing category.', { categoryId: 'Choose an existing category.' })
}
export async function createVendor(actor, input) {
  const { representative, loginEmail, password, ...fields } = input
  await categoryExists(fields.categoryId)
  if (await User.exists({ email: loginEmail })) throw AppError.conflict('This email is already registered.', { loginEmail: 'This email is already registered.' })
  const passwordHash = await User.hashPassword(password)
  const vendor = await Vendor.create({ ...fields, accountStatus: 'pending', isOpen: false })
  let user
  try {
    user = await User.create({ name: representative, email: loginEmail, passwordHash, role: 'vendor', vendorId: vendor._id, club: '' })
  } catch (error) {
    // A local standalone MongoDB does not support transactions. Compensate exactly
    // this newly-created business if the linked account fails (including email races).
    await Vendor.deleteOne({ _id: vendor._id, accountStatus: 'pending' })
    if (error.code === 11000) throw AppError.conflict('This email is already registered.', { loginEmail: 'This email is already registered.' })
    throw error
  }
  await audit(actor, `Created pending vendor: ${vendor.name}`)
  return { vendor, representative: user }
}
export async function editVendor(actor, id, input) {
  const vendor = await find(Vendor, id)
  const { representative, ...fields } = input
  if (fields.categoryId) await categoryExists(fields.categoryId)
  if (fields.type && fields.type !== vendor.type && await Request.exists({ vendorId: vendor._id })) {
    throw AppError.unprocessable('Business type cannot change after service requests exist.', { type: 'Keep the type used by historical requests.' })
  }
  const account = representative ? await User.findOne({ vendorId: vendor._id, role: 'vendor' }) : null
  if (representative && !account) throw AppError.notFound('Representative account not found.')
  Object.assign(vendor, fields)
  await vendor.save()
  if (account) { account.name = representative; await account.save() }
  await audit(actor, `Updated vendor: ${vendor.name}`)
  return vendor
}
export async function changeVendorStatus(actor, id, { action }) {
  const transitions = { approve: ['pending', 'active'], suspend: ['active', 'suspended'], reactivate: ['suspended', 'active'] }
  const before = await find(Vendor, id)
  const [expected, target] = action === 'archive' ? [before.accountStatus, 'archived'] : transitions[action]
  if (before.accountStatus === 'archived' || before.accountStatus !== expected) throw AppError.unprocessable('This status action is no longer available.')
  // Compare-and-set prevents concurrent stale transitions from overwriting each other.
  const vendor = await Vendor.findOneAndUpdate({ _id: id, accountStatus: expected }, { $set: { accountStatus: target, ...(target !== 'active' && { isOpen: false }) } }, { new: true, runValidators: true })
  if (!vendor) throw AppError.conflict('Vendor status changed. Refresh and try again.')
  await audit(actor, `${before.name}: ${expected} → ${target}`)
  return vendor
}

const contentModels = { announcements: Announcement, matches: Match }
export async function content(kind) {
  const now = Date.now()
  return (await contentModels[kind].find().sort({ publishAt: -1, _id: -1 })).map(d => ({ ...json(d), state: publicationState(d, now) }))
}
export function checkMatchDates(item) {
  if (+new Date(item.publishAt) > +new Date(item.matchAt)) throw AppError.badRequest('Publication cannot be after kick-off.', { publishAt: 'Publication cannot be after kick-off.' })
}
export async function saveContent(actor, kind, id, fields) {
  const Model = contentModels[kind]
  const doc = id ? await find(Model, id) : new Model()
  if (doc.removed) throw AppError.unprocessable('Removed content cannot be edited.')
  Object.assign(doc, fields)
  if (kind === 'matches') checkMatchDates(doc)
  await doc.save()
  await audit(actor, `${id ? 'Updated' : 'Created'} ${kind === 'matches' ? 'match screening' : 'announcement'}: ${doc.title ?? `${doc.teamA} vs ${doc.teamB}`}`)
  return { ...json(doc), state: publicationState(doc) }
}
export async function removeContent(actor, kind, id) {
  const doc = await contentModels[kind].findOneAndUpdate({ _id: id, removed: false }, { $set: { removed: true } }, { new: true })
  if (!doc) { await find(contentModels[kind], id); throw AppError.unprocessable('This content is already removed.') }
  await audit(actor, `Removed ${kind === 'matches' ? 'match screening' : 'announcement'}: ${doc.title ?? `${doc.teamA} vs ${doc.teamB}`}`)
  return { ...json(doc), state: 'Removed' }
}
export async function visitors({ search = '' } = {}) {
  const pattern = { $regex: escaped(search), $options: 'i' }
  return User.find({ role: 'visitor', ...(search && { $or: [{ name: pattern }, { email: pattern }] }) }).sort({ name: 1, _id: 1 })
}
export async function setClub(actor, id, club) {
  const before = await find(User, id)
  if (before.role !== 'visitor') throw AppError.unprocessable('Only visitors can receive club permission.')
  const user = await User.findOneAndUpdate({ _id: id, role: 'visitor' }, { $set: { club } }, { new: true, runValidators: true })
  if (!user) throw AppError.conflict('Account changed. Refresh and try again.')
  await audit(actor, `${club ? `Assigned ${club} to` : 'Revoked club permission for'} ${user.name}`)
  return user
}
export const events = ({ status } = {}) => Event.find(status ? { status } : {}).sort({ createdAt: -1, _id: -1 })
export function checkEventDates(item) {
  if (+new Date(item.endAt) <= +new Date(item.startAt)) throw AppError.badRequest('The end time must be after the start time.', { endAt: 'The end time must be after the start time.' })
}
export async function editEvent(actor, id, fields) {
  const before = await find(Event, id)
  if (before.status !== 'pending') throw AppError.unprocessable('Only pending events can be edited.')
  checkEventDates({ ...json(before), ...fields })
  const event = await Event.findOneAndUpdate({ _id: id, status: 'pending', updatedAt: before.updatedAt }, { $set: fields }, { new: true, runValidators: true })
  if (!event) throw AppError.conflict('The event changed. Refresh and try again.')
  await audit(actor, `Edited club event: ${event.title}`)
  return event
}
export async function reviewEvent(actor, id, { decision, reason }) {
  const before = await find(Event, id)
  if (before.status !== 'pending') throw AppError.unprocessable('This event has already been reviewed.')
  if (decision === 'approve' && +before.startAt <= Date.now()) throw AppError.unprocessable('Events that have started cannot be approved.', { startAt: 'Events that have started cannot be approved.' })
  const event = await Event.findOneAndUpdate({ _id: id, status: 'pending', updatedAt: before.updatedAt }, { $set: { status: decision === 'approve' ? 'approved' : 'rejected', rejectReason: decision === 'reject' ? reason : '' } }, { new: true, runValidators: true })
  if (!event) throw AppError.conflict('The event changed. Refresh and try again.')
  await audit(actor, `${decision === 'approve' ? 'Approved' : 'Rejected'} club event: ${event.title}`)
  return event
}
export async function offers({ vendorId, state } = {}) {
  const list = await Offer.find(vendorId ? { vendorId } : {}).sort({ startAt: -1, _id: -1 })
  const vendors = await Vendor.find({ _id: { $in: list.map(o => o.vendorId) } }).select('name')
  const now = Date.now()
  return list.map(o => ({ ...json(o), state: offerState(o, now), vendorName: vendors.find(v => v._id.equals(o.vendorId))?.name ?? 'Unknown business' })).filter(o => !state || o.state === state)
}
export async function removeOffer(actor, id, { reason }) {
  const offer = await Offer.findOneAndUpdate({ _id: id, removed: false }, { $set: { removed: true, removedReason: reason } }, { new: true })
  if (!offer) { await find(Offer, id); throw AppError.unprocessable('This offer is already removed.') }
  await audit(actor, `Removed offer: ${offer.title}`)
  return offer
}
