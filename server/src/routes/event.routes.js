/**
 * /api/events — club representatives submit events and manage their own submissions.
 * Reviewing events is in the admin API (/api/admin/events); the public list of approved events is /api/feed.
 */
import { Router } from 'express'
import * as events from '../controllers/event.controller.js'
import { requireAuth, requireRole, requireClubRep } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { createEventSchema, updateEventSchema } from '../validators/event.schemas.js'

const router = Router()
router.use(requireAuth)

// Submitting and editing need club representative permission right now.
router.post('/', requireClubRep, validate({ body: createEventSchema }), events.submit)
router.patch('/:id', requireClubRep, validate({ params: idParams, body: updateEventSchema }), events.update)

// Seeing and withdrawing your own submissions still works if the permission was later revoked.
router.get('/mine', requireRole('visitor'), events.mine)
router.delete('/:id', requireRole('visitor'), validate({ params: idParams }), events.withdraw)

export default router
