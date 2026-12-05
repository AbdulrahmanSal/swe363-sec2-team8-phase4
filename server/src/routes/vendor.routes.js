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
import {
  updateProfileSchema,
  statusSchema,
  createOfferingSchema,
  updateOfferingSchema,
  createOfferSchema,
  updateOfferSchema,
} from '../validators/vendor.schemas.js'
import { idParams } from '../validators/common.js'

const router = Router()
router.use(requireAuth, requireRole('vendor'))

router.get('/profile', vendor.getProfile)
router.patch('/profile', validate({ body: updateProfileSchema }), vendor.updateProfile)
router.patch('/status', validate({ body: statusSchema }), vendor.setStatus)
router.get('/dashboard', vendor.dashboard)

router.get('/offerings', vendor.listOfferings)
router.post('/offerings', validate({ body: createOfferingSchema }), vendor.createOffering)
router.patch('/offerings/:id', validate({ params: idParams, body: updateOfferingSchema }), vendor.updateOffering)
router.delete('/offerings/:id', validate({ params: idParams }), vendor.removeOffering)

router.get('/offers', vendor.listOffers)
router.post('/offers', validate({ body: createOfferSchema }), vendor.createOffer)
router.patch('/offers/:id', validate({ params: idParams, body: updateOfferSchema }), vendor.updateOffer)
router.delete('/offers/:id', validate({ params: idParams }), vendor.removeOffer)

export default router
