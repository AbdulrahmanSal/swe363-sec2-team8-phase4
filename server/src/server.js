/** Entry point: check config, connect to MongoDB, then start listening. */
import { createApp } from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { env, assertEnv } from './config/env.js'

async function start() {
  assertEnv()
  await connectDB(env.mongoUri)
  const app = createApp()
  const server = app.listen(env.port, () => {
    console.log(`KFUPM Mall Hub API listening on http://localhost:${env.port}/api`)
  })

  const shutdown = async (signal) => {
    console.log(`${signal} received, closing server`)
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

start().catch((err) => {
  console.error(`Server failed to start: ${err.message}`)
  process.exit(1)
})
