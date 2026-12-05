/** /api/requests routes. Every route needs a logged-in user. */
import { Router } from 'express'
import * as requests from '../controllers/request.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  createOrderSchema,
  createAppointmentSchema,
  createLaundrySchema,
  changeStatusSchema,
  rescheduleSchema,
  requestIdParams,
  listQuerySchema,
  slotsQuerySchema,
} from '../validators/request.schemas.js'

const router = Router()
router.use(requireAuth)

// Fixed paths first, so they are not mistaken for an :id.
router.get('/barber-slots', validate({ query: slotsQuerySchema }), requests.barberSlots)
router.post('/orders', requireRole('visitor'), validate({ body: createOrderSchema }), requests.createOrder)
router.post('/appointments', requireRole('visitor'), validate({ body: createAppointmentSchema }), requests.createAppointment)
router.post('/laundry', requireRole('visitor'), validate({ body: createLaundrySchema }), requests.createLaundry)

router.get('/', validate({ query: listQuerySchema }), requests.list)
router.get('/:id', validate({ params: requestIdParams }), requests.getOne)
router.patch('/:id/status', requireRole('visitor', 'vendor'), validate({ params: requestIdParams, body: changeStatusSchema }), requests.changeStatus)
router.patch('/:id/reschedule', requireRole('visitor'), validate({ params: requestIdParams, body: rescheduleSchema }), requests.reschedule)

export default router
