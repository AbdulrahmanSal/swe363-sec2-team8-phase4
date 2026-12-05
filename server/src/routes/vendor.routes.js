/**
 * /api/vendor — the vendor representative's workspace (S12–S16).
 * Vendor accounts only; requireAuth already refuses representatives whose business is not active,
 * and sets req.vendor to their own business.
 * The business's requests are listed by the requests API (GET /api/requests).
 */
import { Router } from 'express'
import * as vendor from '../controllers/vendor.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { updateProfileSchema, statusSchema } from '../validators/vendor.schemas.js'

const router = Router()
router.use(requireAuth, requireRole('vendor'))

router.get('/profile', vendor.getProfile)
router.patch('/profile', validate({ body: updateProfileSchema }), vendor.updateProfile)
router.patch('/status', validate({ body: statusSchema }), vendor.setStatus)
router.get('/dashboard', vendor.dashboard)

export default router
