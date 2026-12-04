import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Fixed values for tests only; the real .env is never read for these.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-not-used-anywhere-else-0123456789',
      JWT_EXPIRES_IN: '1h',
      BCRYPT_ROUNDS: '4',
    },
    // The first run may download a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120000,
    testTimeout: 20000,
  },
})
