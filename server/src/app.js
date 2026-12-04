/**
 * Builds the Express app without starting it, so tests can call it with supertest.
 * Order: security headers → CORS → body parsing → logging → routes.
 */
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.js'
import apiRoutes from './routes/index.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: env.clientOrigins }))
  app.use(express.json({ limit: '100kb' }))
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'))

  app.use('/api', apiRoutes)

  return app
}
