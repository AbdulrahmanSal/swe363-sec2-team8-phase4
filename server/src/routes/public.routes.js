import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import * as content from '../controllers/public.controller.js'

const router = Router()

router.get('/categories', optionalAuth, content.categories)

export default router
