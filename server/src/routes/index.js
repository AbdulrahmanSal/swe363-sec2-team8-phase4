/**
 * Mounts every feature router under /api.
 * Each team member adds their router here with one line (see README "Adding a new API area").
 */
import { Router } from 'express'
import { dbState } from '../config/db.js'
import authRoutes from './auth.routes.js'
import requestRoutes from './request.routes.js'
import adminRoutes from './admin.routes.js'

const router = Router()

// GET /api/health — quick check that the API and the database connection are up.
router.get('/health', (req, res) => {
  const database = dbState()
  res.status(database === 'connected' ? 200 : 503).json({ status: database === 'connected' ? 'ok' : 'degraded', database })
})

router.use('/auth', authRoutes) // Abdulrahman: register, login, profile
router.use('/requests', requestRoutes) // Abdulrahman: orders, barber bookings, laundry, status changes
router.use('/admin', adminRoutes) // Ibrahim: mall administration (categories router must be mounted above this line)

// Teammates: add your routers here, for example
// router.use('/vendors', vendorRoutes)   // Mohammed (public) / Khaled (vendor management)
// router.use('/admin', adminRoutes)      // Ibrahim

export default router
