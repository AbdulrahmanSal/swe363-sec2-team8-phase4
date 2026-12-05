import { describe, expect, it } from 'vitest'
import * as schemas from '../../src/validators/admin.schemas.js'
import { publicationState, offerState, checkMatchDates, checkEventDates } from '../../src/services/admin.service.js'
import { defaultHours } from '../../src/models/index.js'

const vendor = () => ({ representative: 'Ibrahim', loginEmail: 'new@demo.test', password: 'Example123', name: 'Test shop', type: 'store', categoryId: '123456789012345678901234', location: 'Unit 1', weeklyHours: defaultHours() })
describe('admin input allowlists', () => {
  it('validates vendor creation and normalises email', () => {
    expect(schemas.createVendor.parse({ ...vendor(), loginEmail: ' NEW@demo.test ' }).loginEmail).toBe('new@demo.test')
  })
  it.each(['role', 'passwordHash', 'accountStatus', 'isOpen', 'id'])('rejects privileged field %s on creation', key => {
    expect(schemas.createVendor.safeParse({ ...vendor(), [key]: 'injected' }).success).toBe(false)
  })
  it.each(['loginEmail', 'emailOfRepresentative', 'role', 'accountStatus', 'password'])('rejects protected edit field %s', key => {
    expect(schemas.editVendor.safeParse({ [key]: 'injected' }).success).toBe(false)
  })
  it('does not reset omitted optional fields on PATCH', () => expect(schemas.editVendor.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' }))
  it('rejects empty updates', () => expect(schemas.editVendor.safeParse({}).success).toBe(false))
  it('requires exactly seven ordered days and valid hours', () => {
    for (const weeklyHours of [[], defaultHours().slice(1), [...defaultHours()].reverse(), defaultHours().map(h => ({ ...h, close: '09:00' })), defaultHours().map(h => ({ ...h, open: '24:00' }))]) {
      expect(schemas.createVendor.safeParse({ ...vendor(), weeklyHours }).success).toBe(false)
    }
    expect(schemas.createVendor.safeParse({ ...vendor(), weeklyHours: defaultHours().map(h => ({ ...h, closed: true, open: '22:00', close: '09:00' })) }).success).toBe(true)
  })
  it('requires a valid Saudi phone when supplied', () => {
    expect(schemas.createVendor.safeParse({ ...vendor(), phone: '0500000012' }).success).toBe(true)
    expect(schemas.createVendor.safeParse({ ...vendor(), phone: '123' }).success).toBe(false)
  })
  it.each(['short', 'onlyletters', '123456789', 'é'.repeat(36) + 'A1'])('rejects invalid/over-byte-limit passwords', password => {
    expect(schemas.createVendor.safeParse({ ...vendor(), password }).success).toBe(false)
  })
  it('bounds activity limit and rejects injection-shaped search parameters', () => {
    expect(schemas.activityQuery.parse({})).toEqual({ limit: 20 })
    for (const limit of [0, 101, 'nan', 1.5]) expect(schemas.activityQuery.safeParse({ limit }).success).toBe(false)
    expect(schemas.vendorQuery.safeParse({ search: { $ne: '' } }).success).toBe(false)
    expect(schemas.vendorQuery.safeParse({ status: 'invalid' }).success).toBe(false)
  })
  it('requires non-whitespace rejection/removal/club reasons', () => {
    expect(schemas.reviewEvent.safeParse({ decision: 'reject', reason: ' ' }).success).toBe(false)
    expect(schemas.reviewEvent.safeParse({ decision: 'approve' }).success).toBe(true)
    expect(schemas.removeOffer.safeParse({ reason: ' ' }).success).toBe(false)
    expect(schemas.club.safeParse({ club: '' }).success).toBe(false)
  })
})
describe('admin dates and visibility states', () => {
  const now = Date.parse('2030-01-01T10:00:00Z')
  it('computes exact publication and offer boundaries', () => {
    expect(publicationState({ publishAt: now }, now)).toBe('Published')
    expect(publicationState({ publishAt: now + 1 }, now)).toBe('Scheduled')
    expect(publicationState({ publishAt: now, removed: true }, now)).toBe('Removed')
    expect(offerState({ startAt: now, endAt: now + 1 }, now)).toBe('active')
    expect(offerState({ startAt: now - 1, endAt: now }, now)).toBe('expired')
    expect(offerState({ startAt: now + 1, endAt: now + 2 }, now)).toBe('scheduled')
    expect(offerState({ removed: true }, now)).toBe('removed')
  })
  it('validates merged date pairs, not just supplied PATCH fields', () => {
    expect(() => checkMatchDates({ publishAt: now + 1, matchAt: now })).toThrow('Publication cannot be after kick-off.')
    expect(() => checkMatchDates({ publishAt: now, matchAt: now })).not.toThrow()
    expect(() => checkEventDates({ startAt: now, endAt: now })).toThrow('The end time must be after the start time.')
  })
})
