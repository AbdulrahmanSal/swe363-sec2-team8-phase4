import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Ibrahim's admin tests: `npm test` runs them with Vitest in a simulated browser (jsdom).
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    globals: true,
    // The back-end has its own tests and dependencies: run them with `npm test` inside server/.
    exclude: ['**/node_modules/**', 'server/**'],
  },
})
