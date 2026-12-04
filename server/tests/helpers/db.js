/**
 * Test database. By default an in-memory MongoDB (mongodb-memory-server; the first run downloads it).
 * To use another server instead, set MONGODB_TEST_URI, e.g. a local mongod:
 *   MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm test
 * Each test file gets its own randomly named database, which is dropped at the end.
 * MONGODB_URI (your real database) is never used by the tests.
 */
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { seedDatabase } from '../../src/seed/seedDatabase.js'

let memoryServer

export async function connectTestDB() {
  let uri = process.env.MONGODB_TEST_URI
  if (!uri) {
    memoryServer = await MongoMemoryServer.create()
    uri = memoryServer.getUri()
  }
  const dbName = `kfupm_mall_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  await mongoose.connect(uri, { dbName })
}

export async function closeTestDB() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  if (memoryServer) await memoryServer.stop()
}

/** Resets to the Phase 4 demo data (same as `npm run seed`). */
export const resetData = () => seedDatabase()
