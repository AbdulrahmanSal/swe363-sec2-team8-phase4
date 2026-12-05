/** categories — directory categories (S19). Phase 4 shape: { id, name } */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Enter the category name.'], trim: true, maxlength: [50, 'Keep the name under 50 characters.'] },
  },
  { timestamps: true },
)

// "Restaurants" and "restaurants" count as the same category.
categorySchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })
categorySchema.plugin(toJSON)

export const Category = mongoose.model('Category', categorySchema)
