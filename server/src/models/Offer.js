/**
 * offers — time-limited promotions by a vendor (S16), moderated by the admin (S23).
 * Phase 4 shape: { id, vendorId, title, description, startAt, endAt, removed, removedReason }
 */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const offerSchema = new mongoose.Schema(
  {
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    title: { type: String, required: [true, 'Enter the offer title.'], trim: true, maxlength: [100, 'Keep the title under 100 characters.'] },
    description: { type: String, trim: true, maxlength: [500, 'Keep the description under 500 characters.'], default: '' },
    startAt: { type: Date, required: [true, 'Choose the start date.'] },
    endAt: { type: Date, required: [true, 'Choose the end date.'] },
    removed: { type: Boolean, default: false },
    removedReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
)

offerSchema.path('endAt').validate(function (endAt) {
  return !this.startAt || endAt > this.startAt
}, 'The end date must be after the start date.')

offerSchema.index({ vendorId: 1 })
offerSchema.index({ removed: 1, endAt: 1 })
offerSchema.plugin(toJSON)

export const Offer = mongoose.model('Offer', offerSchema)
