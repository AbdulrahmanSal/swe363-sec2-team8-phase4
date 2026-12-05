/** matches — match screenings in the mall (S20). Phase 4 shape: { id, teamA, teamB, matchAt, location, publishAt, removed } */
import mongoose from 'mongoose'
import { toJSON } from './plugins/toJSON.js'

const matchSchema = new mongoose.Schema(
  {
    teamA: { type: String, required: [true, 'Enter the first team.'], trim: true, maxlength: 60 },
    teamB: { type: String, required: [true, 'Enter the second team.'], trim: true, maxlength: 60 },
    matchAt: { type: Date, required: [true, 'Choose the match time.'] },
    location: { type: String, required: [true, 'Enter where it is shown.'], trim: true, maxlength: 120 },
    publishAt: { type: Date, required: [true, 'Choose when to publish.'] },
    removed: { type: Boolean, default: false },
  },
  { timestamps: true },
)

matchSchema.index({ removed: 1, matchAt: 1 })
matchSchema.plugin(toJSON)

export const Match = mongoose.model('Match', matchSchema)
