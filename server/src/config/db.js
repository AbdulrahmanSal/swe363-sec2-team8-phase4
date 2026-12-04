/** MongoDB connection through Mongoose (Atlas or a local instance — only the URI changes). */
import mongoose from 'mongoose'

// Reject query filters on fields that are not in the schema instead of silently ignoring them.
mongoose.set('strictQuery', true)

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
  // Never log the URI itself: it contains the database password.
  const { host, name } = mongoose.connection
  console.log(`MongoDB connected (${host}/${name})`)
  return mongoose.connection
}

export async function disconnectDB() {
  await mongoose.disconnect()
}

/** 'connected' | 'connecting' | 'disconnected' | ... — used by the health check. */
export function dbState() {
  return mongoose.STATES[mongoose.connection.readyState] ?? 'unknown'
}
