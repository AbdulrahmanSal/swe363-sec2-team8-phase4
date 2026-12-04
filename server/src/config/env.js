/**
 * Reads and checks environment variables once, so the rest of the code never touches process.env.
 * Values come from server/.env (see .env.example). In tests, tests/setup.js sets them instead.
 */
import dotenv from 'dotenv'

dotenv.config({ quiet: true })

const nodeEnv = process.env.NODE_ENV || 'development'

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  // Comma-separated list of front-end origins allowed by CORS.
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
}

/** Stops the server early with a clear message when a required variable is missing. */
export function assertEnv() {
  const missing = []
  if (!env.mongoUri) missing.push('MONGODB_URI')
  if (!env.jwtSecret) missing.push('JWT_SECRET')
  if (missing.length) {
    throw new Error(`Missing environment variable(s): ${missing.join(', ')}. Copy server/.env.example to server/.env and fill them in.`)
  }
  if (env.isProduction && env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.')
  }
}
