import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import * as schema from '../validators/admin.schemas.js'
import * as admin from '../controllers/admin.controller.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))
router.get('/dashboard', admin.dashboard)
router.get('/activity', validate({ query: schema.activityQuery }), admin.activity)
router.get('/vendors', validate({ query: schema.vendorQuery }), admin.vendors)
router.post('/vendors', validate({ body: schema.createVendor }), admin.createVendor)
router.patch('/vendors/:id', validate({ params: idParams, body: schema.editVendor }), admin.editVendor)
router.patch('/vendors/:id/status', validate({ params: idParams, body: schema.vendorStatus }), admin.changeVendorStatus)
for (const [kind, create, edit] of [['announcements', schema.announcement, schema.editAnnouncement], ['matches', schema.match, schema.editMatch]]) {
  router.get(`/${kind}`, admin.listContent(kind))
  router.post(`/${kind}`, validate({ body: create }), admin.saveContent(kind))
  router.patch(`/${kind}/:id`, validate({ params: idParams, body: edit }), admin.saveContent(kind))
  router.delete(`/${kind}/:id`, validate({ params: idParams }), admin.removeContent(kind))
}
router.get('/visitors', validate({ query: schema.visitorQuery }), admin.visitors)
router.put('/users/:id/club', validate({ params: idParams, body: schema.club }), admin.setClub)
router.delete('/users/:id/club', validate({ params: idParams }), admin.revokeClub)
router.get('/events', validate({ query: schema.eventQuery }), admin.events)
router.patch('/events/:id', validate({ params: idParams, body: schema.editEvent }), admin.editEvent)
router.patch('/events/:id/review', validate({ params: idParams, body: schema.reviewEvent }), admin.reviewEvent)
router.get('/offers', validate({ query: schema.offerQuery }), admin.offers)
router.patch('/offers/:id/remove', validate({ params: idParams, body: schema.removeOffer }), admin.removeOffer)
export default router
