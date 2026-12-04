/**
 * Mounts every feature router under /api.
 * Each team member adds their router here with one line (see README "Adding a new API area").
 */
import { Router } from 'express'
import { dbState } from '../config/db.js'

const router = Router()

// GET /api/health — quick check that the API and the database connection are up.
router.get('/health', (req, res) => {
  const database = dbState()
  res.status(database === 'connected' ? 200 : 503).json({ status: database === 'connected' ? 'ok' : 'degraded', database })
})

export default router
