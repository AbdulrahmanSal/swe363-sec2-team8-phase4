/**
 * events — club events submitted by club representatives (S11) and reviewed by the admin (S22).
 * Phase 4 shape: { id, club, submittedBy, title, description, location, startAt, endAt,
 *                  status: 'pending'|'approved'|'rejected', rejectReason, createdAt }
 */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

export const EVENT_STATUSES = ['pending', 'approved', 'rejected']

const eventSchema = new mongoose.Schema(
  {
    club: { type: String, required: true, trim: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: [true, 'Enter the event title.'], trim: true, maxlength: [100, 'Keep the title under 100 characters.'] },
    description: { type: String, required: [true, 'Describe the event.'], trim: true, maxlength: [1000, 'Keep the description under 1000 characters.'] },
    location: { type: String, required: [true, 'Enter where in the mall the event takes place.'], trim: true, maxlength: 120 },
    startAt: { type: Date, required: [true, 'Choose the start date and time.'] },
    endAt: { type: Date, required: [true, 'Choose the end date and time.'] },
    status: { type: String, enum: EVENT_STATUSES, default: 'pending' },
    rejectReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
)

eventSchema.path('endAt').validate(function (endAt) {
  return !this.startAt || endAt > this.startAt
}, 'The end time must be after the start time.')

eventSchema.index({ status: 1, startAt: 1 })
eventSchema.index({ submittedBy: 1 })
eventSchema.plugin(toJSON)

export const Event = mongoose.model('Event', eventSchema)
