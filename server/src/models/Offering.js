/**
 * offerings — menu items and services a vendor lists (S14).
 * Phase 4 shape: { id, vendorId, name, description, price: number|null, available, removed }
 * price null = "price on request" (e.g. dry cleaning). Removed items stay for old requests.
 */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const offeringSchema = new mongoose.Schema(
  {
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    name: { type: String, required: [true, 'Enter the item name.'], trim: true, maxlength: [80, 'Keep the name under 80 characters.'] },
    description: { type: String, trim: true, maxlength: [300, 'Keep the description under 300 characters.'], default: '' },
    price: { type: Number, min: [0, 'The price cannot be negative.'], max: [100000, 'The price is too high.'], default: null },
    available: { type: Boolean, default: true },
    removed: { type: Boolean, default: false },
  },
  { timestamps: true },
)

offeringSchema.index({ vendorId: 1, removed: 1 })
offeringSchema.plugin(toJSON)

export const Offering = mongoose.model('Offering', offeringSchema)
