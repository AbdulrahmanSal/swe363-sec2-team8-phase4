/** announcements — official mall news (S20). Phase 4 shape: { id, title, message, publishAt, removed } */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Enter the title.'], trim: true, maxlength: [100, 'Keep the title under 100 characters.'] },
    message: { type: String, required: [true, 'Enter the message.'], trim: true, maxlength: [1000, 'Keep the message under 1000 characters.'] },
    publishAt: { type: Date, required: [true, 'Choose when to publish.'] },
    removed: { type: Boolean, default: false },
  },
  { timestamps: true },
)

announcementSchema.index({ removed: 1, publishAt: -1 })
announcementSchema.plugin(toJSON)

export const Announcement = mongoose.model('Announcement', announcementSchema)
