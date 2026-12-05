/** Service rules with mocked model boundaries; real persistence is tested separately. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as service from '../../src/services/admin.service.js'
import { User, Vendor, Category, Event, Offer, Request, logActivity } from '../../src/models/index.js'
vi.mock('../../src/models/index.js', () => {
  const model = name => ({ modelName: name, exists: vi.fn(), findById: vi.fn(), findOne: vi.fn(), find: vi.fn(), create: vi.fn(), deleteOne: vi.fn(), findOneAndUpdate: vi.fn(), hashPassword: vi.fn(), aggregate: vi.fn() })
  return { User: model('User'), Vendor: model('Vendor'), Category: model('Category'), Event: model('Event'), Offer: model('Offer'), Request: model('Request'), Activity: model('Activity'), Announcement: model('Announcement'), Match: model('Match'), logActivity: vi.fn() }
})
const actor = { name: 'Admin' }
const doc = fields => ({ _id: 'id', id: 'id', name: 'Shop', ...fields, toJSON() { return { ...fields } }, save: vi.fn().mockResolvedValue(undefined) })
const body = { representative: 'Rep', loginEmail: 'rep@demo.test', password: 'Example123', name: 'Shop', type: 'store', categoryId: 'cat' }
beforeEach(() => vi.resetAllMocks())
describe('admin service business rules', () => {
  it('hashes credentials, forces pending/closed and audits linked vendor creation', async () => {
    Category.exists.mockResolvedValue({}); User.exists.mockResolvedValue(null); User.hashPassword.mockResolvedValue('test-hash')
    Vendor.create.mockResolvedValue(doc({ accountStatus: 'pending' })); User.create.mockResolvedValue(doc({ role: 'vendor' }))
    await service.createVendor(actor, body)
    expect(User.hashPassword).toHaveBeenCalledWith(body.password)
    expect(Vendor.create).toHaveBeenCalledWith(expect.objectContaining({ accountStatus: 'pending', isOpen: false }))
    expect(User.create).toHaveBeenCalledWith({ name: 'Rep', email: body.loginEmail, passwordHash: 'test-hash', role: 'vendor', vendorId: 'id', club: '' })
    expect(logActivity).toHaveBeenCalledWith('Created pending vendor: Shop', 'Admin')
  })
  it('does not create a business for a nonexistent category or duplicate email', async () => {
    Category.exists.mockResolvedValue(null)
    await expect(service.createVendor(actor, body)).rejects.toMatchObject({ status: 400, fields: { categoryId: expect.any(String) } })
    Category.exists.mockResolvedValue({}); User.exists.mockResolvedValue({})
    await expect(service.createVendor(actor, body)).rejects.toMatchObject({ status: 409, fields: { loginEmail: expect.any(String) } })
    expect(Vendor.create).not.toHaveBeenCalled()
  })
  it('compensates only its newly created vendor on user failure, including duplicate races', async () => {
    Category.exists.mockResolvedValue({}); Vendor.create.mockResolvedValue(doc({})); User.create.mockRejectedValue(Object.assign(new Error('duplicate'), { code: 11000 }))
    await expect(service.createVendor(actor, body)).rejects.toMatchObject({ status: 409 })
    expect(Vendor.deleteOne).toHaveBeenCalledWith({ _id: 'id', accountStatus: 'pending' })
    expect(logActivity).not.toHaveBeenCalled()
  })
  it('keeps a business type tied to historical requests', async () => {
    Vendor.findById.mockResolvedValue(doc({ type: 'restaurant' })); Request.exists.mockResolvedValue({})
    await expect(service.editVendor(actor, 'id', { type: 'barber' })).rejects.toMatchObject({ status: 422 })
  })
  it('rejects invalid or stale vendor status transitions', async () => {
    Vendor.findById.mockResolvedValue(doc({ accountStatus: 'active' }))
    await expect(service.changeVendorStatus(actor, 'id', { action: 'approve' })).rejects.toMatchObject({ status: 422 })
    Vendor.findOneAndUpdate.mockResolvedValue(null)
    await expect(service.changeVendorStatus(actor, 'id', { action: 'suspend' })).rejects.toMatchObject({ status: 409 })
    Vendor.findById.mockResolvedValue(doc({ accountStatus: 'archived' }))
    await expect(service.changeVendorStatus(actor, 'id', { action: 'reactivate' })).rejects.toMatchObject({ status: 422 })
  })
  it('suspends with a compare-and-set and closes new requests without deleting history', async () => {
    Vendor.findById.mockResolvedValue(doc({ accountStatus: 'active' })); Vendor.findOneAndUpdate.mockResolvedValue(doc({ accountStatus: 'suspended' }))
    await service.changeVendorStatus(actor, 'id', { action: 'suspend' })
    expect(Vendor.findOneAndUpdate).toHaveBeenCalledWith({ _id: 'id', accountStatus: 'active' }, { $set: { accountStatus: 'suspended', isOpen: false } }, expect.any(Object))
    expect(Request.deleteOne).not.toHaveBeenCalled()
    expect(logActivity).toHaveBeenCalled()
  })
  it('grants club permission only to visitor accounts', async () => {
    User.findById.mockResolvedValue(doc({ role: 'vendor' }))
    await expect(service.setClub(actor, 'id', 'Club')).rejects.toMatchObject({ status: 422 })
    expect(User.findOneAndUpdate).not.toHaveBeenCalled()
    User.findById.mockResolvedValue(doc({ role: 'visitor' })); User.findOneAndUpdate.mockResolvedValue(doc({ club: '' }))
    await service.setClub(actor, 'id', '')
    expect(Event.deleteOne).not.toHaveBeenCalled()
  })
  it('allows editing only pending events and validates merged dates', async () => {
    Event.findById.mockResolvedValue(doc({ status: 'approved' }))
    await expect(service.editEvent(actor, 'id', { title: 'New' })).rejects.toMatchObject({ status: 422 })
    Event.findById.mockResolvedValue(doc({ status: 'pending', startAt: '2030-01-02T00:00:00Z', endAt: '2030-01-03T00:00:00Z' }))
    await expect(service.editEvent(actor, 'id', { endAt: '2030-01-01T00:00:00Z' })).rejects.toMatchObject({ status: 400 })
  })
  it('blocks started approvals and repeated reviews; keeps rejection reasons', async () => {
    Event.findById.mockResolvedValue(doc({ status: 'pending', startAt: new Date(0) }))
    await expect(service.reviewEvent(actor, 'id', { decision: 'approve' })).rejects.toMatchObject({ status: 422, fields: { startAt: expect.any(String) } })
    Event.findOneAndUpdate.mockResolvedValue(doc({ title: 'Meetup', status: 'rejected' }))
    await service.reviewEvent(actor, 'id', { decision: 'reject', reason: 'Missing details' })
    expect(Event.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }), { $set: { status: 'rejected', rejectReason: 'Missing details' } }, expect.any(Object))
    Event.findById.mockResolvedValue(doc({ status: 'rejected' }))
    await expect(service.reviewEvent(actor, 'id', { decision: 'approve' })).rejects.toMatchObject({ status: 422 })
  })
  it('soft removes offers with reasons and rejects repeat removals without overwriting them', async () => {
    Offer.findOneAndUpdate.mockResolvedValue(doc({ title: 'Offer', removed: true }))
    await service.removeOffer(actor, 'id', { reason: 'Incorrect details' })
    expect(Offer.findOneAndUpdate).toHaveBeenCalledWith({ _id: 'id', removed: false }, { $set: { removed: true, removedReason: 'Incorrect details' } }, { new: true })
    Offer.findOneAndUpdate.mockResolvedValue(null); Offer.findById.mockResolvedValue(doc({ removed: true }))
    await expect(service.removeOffer(actor, 'id', { reason: 'Overwrite' })).rejects.toMatchObject({ status: 422 })
  })
})
