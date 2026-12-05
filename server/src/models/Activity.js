/** activity — recent actions shown on the admin dashboard (S17). Phase 4 shape: { id, at, actor, text } */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const activitySchema = new mongoose.Schema({
  at: { type: Date, default: Date.now },
  actor: { type: String, trim: true, default: 'System' },
  text: { type: String, required: true, trim: true, maxlength: 300 },
})

activitySchema.index({ at: -1 })
activitySchema.plugin(toJSON)

export const Activity = mongoose.model('Activity', activitySchema)

/** Adds one activity entry. Never fails the main action: a logging problem is only printed. */
export async function logActivity(text, actor = 'System') {
  try {
    await Activity.create({ text, actor })
  } catch (err) {
    console.error(`Could not log activity: ${err.message}`)
  }
}
