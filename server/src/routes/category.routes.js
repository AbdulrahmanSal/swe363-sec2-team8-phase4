/**
 * /api/admin/categories — directory categories (S19), administrators only.
 * Mounted on its own line above the rest of the admin API in routes/index.js.
 * The public list for the directory filter is GET /api/categories.
 */
import { Router } from 'express'
import * as categories from '../controllers/category.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { categorySchema } from '../validators/category.schemas.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

router.get('/', categories.list)
router.post('/', validate({ body: categorySchema }), categories.create)
router.patch('/:id', validate({ params: idParams, body: categorySchema }), categories.rename)
router.delete('/:id', validate({ params: idParams }), categories.remove)

export default router
