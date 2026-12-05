/**
 * npm run seed — reset the database to the Phase 4 demo data.
 * WARNING: deletes every record in the collections it fills. Refuses to run in production
 * unless you pass --force.
 */
import { connectDB, disconnectDB } from '../config/db.js'
import { env } from '../config/env.js'
import { seedDatabase } from './seedDatabase.js'

async function main() {
  if (!env.mongoUri) throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env first.')
  if (env.isProduction && !process.argv.includes('--force')) {
    throw new Error('NODE_ENV is production: seeding would delete real data. Re-run with --force if you are sure.')
  }
  await connectDB(env.mongoUri)
  const counts = await seedDatabase()
  console.table(counts)
  console.log('Demo data loaded. Every demo account uses the password Demo1234 (e.g. visitor@demo.test).')
}

main()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`)
    process.exitCode = 1
  })
  .finally(() => disconnectDB())
