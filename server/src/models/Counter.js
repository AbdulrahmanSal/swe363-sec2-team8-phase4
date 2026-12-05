/**
 * counters — named sequences, used for readable request numbers (ORD-1008, APT-1009, ...).
 * $inc on one document is atomic, so two requests created at the same moment never share a number.
 */
import mongoose from 'mongoose'

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
})

counterSchema.statics.next = async function (name, start = 1000) {
  // Make sure the counter exists with its starting value, then increment it.
  await this.updateOne({ _id: name }, { $setOnInsert: { seq: start } }, { upsert: true })
  const counter = await this.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { returnDocument: 'after' })
  return counter.seq
}

export const Counter = mongoose.model('Counter', counterSchema)
