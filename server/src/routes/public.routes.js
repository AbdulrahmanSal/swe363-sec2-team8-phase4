import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { feedQuery, vendorListQuery } from '../validators/public.schemas.js'
import * as content from '../controllers/public.controller.js'

const router = Router()

router.get('/categories', optionalAuth, content.categories)

router.get('/vendors', optionalAuth, validate({ query: vendorListQuery }), content.vendors)
router.get('/vendors/:id', optionalAuth, validate({ params: idParams }), content.vendor)

router.get('/feed', optionalAuth, validate({ query: feedQuery }), content.feed)

export default router
