import { z } from 'zod'
import { VENDOR_TYPES } from '../models/Vendor.js'
import { objectId, optionalText } from './common.js'

const omitBlank = (value) => typeof value === 'string' && !value.trim() ? undefined : value

export const vendorListQuery = z.object({
  search: optionalText('the search', 80),
  categoryId: z.preprocess(omitBlank, objectId('category id').optional()),
  type: z.preprocess(omitBlank, z.enum(VENDOR_TYPES, { error: 'Choose restaurant, barber, laundry or store.' }).optional()),
})

export const feedQuery = z.object({
  kind: z.enum(['all', 'announcements', 'events', 'offers', 'matches'], {
    error: 'Choose all, announcements, events, offers or matches.',
  }).default('all'),
})
