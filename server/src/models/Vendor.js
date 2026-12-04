/**
 * vendors — mall businesses.
 * Phase 4 shape: { id, name, type, categoryId, description, location, email, phone, isOpen,
 *                  accountStatus, weeklyHours: [{ day, open, close, closed }] (Sunday first) }
 */
import mongoose from 'mongoose'
import { DAYS } from '../shared/rules.js'
import { toJSON } from './plugins/toJSON.js'

export const VENDOR_TYPES = ['restaurant', 'barber', 'laundry', 'store']
export const ACCOUNT_STATUSES = ['pending', 'active', 'suspended', 'archived']

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

const hoursSchema = new mongoose.Schema(
  {
    day: { type: String, enum: DAYS, required: true },
    open: { type: String, match: [HHMM, 'Use HH:MM for opening time.'], default: '10:00' },
    close: { type: String, match: [HHMM, 'Use HH:MM for closing time.'], default: '22:00' },
    closed: { type: Boolean, default: false },
  },
  { _id: false },
)

hoursSchema.path('close').validate(function (close) {
  return this.closed || close > this.open
}, 'Closing time must be after opening time.')

export const defaultHours = () => DAYS.map((day) => ({ day, open: '10:00', close: '22:00', closed: false }))

const vendorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Enter the business name.'], trim: true, maxlength: [80, 'Keep the name under 80 characters.'] },
    type: { type: String, enum: { values: VENDOR_TYPES, message: 'Choose restaurant, barber, laundry or store.' }, required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Choose a category.'] },
    description: { type: String, trim: true, maxlength: [500, 'Keep the description under 500 characters.'], default: '' },
    location: { type: String, trim: true, maxlength: [120, 'Keep the location under 120 characters.'], default: '' },
    email: { type: String, trim: true, lowercase: true, default: '', match: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'] },
    phone: { type: String, trim: true, default: '', match: [/^$|^05\d{8}$/, 'Use a Saudi mobile number: 05 followed by 8 digits.'] },
    isOpen: { type: Boolean, default: false },
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, default: 'pending' },
    weeklyHours: {
      type: [hoursSchema],
      default: defaultHours,
      validate: {
        validator: (hours) => hours.length === 7 && DAYS.every((d) => hours.some((h) => h.day === d)),
        message: 'Weekly hours must list each day of the week once.',
      },
    },
  },
  { timestamps: true },
)

vendorSchema.index({ accountStatus: 1, type: 1 })
vendorSchema.index({ categoryId: 1 })
vendorSchema.plugin(toJSON)

export const Vendor = mongoose.model('Vendor', vendorSchema)
