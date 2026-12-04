/**
 * users — visitors (some are club representatives), vendor representatives and administrators.
 * Phase 4 shape: { id, name, email, password, role, club, vendorId? }
 * The password is never stored: only a bcrypt hash, which is hidden from queries and JSON by default.
 */
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { env } from '../config/env.js'
import { toJSON } from './plugins/toJSON.js'

export const ROLES = ['visitor', 'vendor', 'admin']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Enter your name.'], trim: true, maxlength: [80, 'Keep the name under 80 characters.'] },
    email: {
      type: String,
      required: [true, 'Enter your email.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'visitor' },
    // '' for normal visitors; the club name for club representatives (assigned by an admin).
    club: { type: String, trim: true, default: '' },
    // Only for vendor representatives: the business they manage.
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: undefined,
      required: [function () { return this.role === 'vendor' }, 'A vendor account must be linked to a business.'],
    },
  },
  { timestamps: true },
)

userSchema.index({ role: 1 })
userSchema.plugin(toJSON, { hide: ['passwordHash'] })

userSchema.statics.hashPassword = function (plain) {
  return bcrypt.hash(plain, env.bcryptRounds)
}

/** Compares a plain password with the stored hash. The query must have used .select('+passwordHash'). */
userSchema.methods.checkPassword = function (plain) {
  if (!this.passwordHash) return Promise.resolve(false)
  return bcrypt.compare(plain, this.passwordHash)
}

export const User = mongoose.model('User', userSchema)
