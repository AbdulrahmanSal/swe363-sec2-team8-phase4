/** /api/auth routes. */
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import * as auth from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { registerSchema, loginSchema, updateMeSchema, changePasswordSchema } from '../validators/auth.schemas.js'
import { env } from '../config/env.js'

const router = Router()

// Slows down password guessing: at most 20 login/register attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) =>
    res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Wait a few minutes and try again.' } }),
})

router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register)
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login)
router.get('/me', requireAuth, auth.me)
router.patch('/me', requireAuth, validate({ body: updateMeSchema }), auth.updateMe)
router.patch('/me/password', requireAuth, validate({ body: changePasswordSchema }), auth.changePassword)

export default router
