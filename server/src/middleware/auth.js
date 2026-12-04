/**
 * Authentication and role checks.
 *
 *   router.get('/mine', requireAuth, handler)                          any logged-in user
 *   router.post('/', requireAuth, requireRole('visitor'), handler)       visitors only
 *   router.patch('/:id', requireAuth, requireRole('vendor', 'admin'), handler)
 *   router.post('/events', requireAuth, requireClubRep, handler)       club representatives only
 *   router.get('/feed', optionalAuth, handler)                         public, but knows the user if logged in
 *
 * The client sends `Authorization: Bearer <token>` (the token comes from /api/auth/login).
 * After requireAuth: req.user is the User document, and for vendors req.vendor is their business.
 */
import { User, Vendor } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { verifyToken } from '../utils/token.js'

function readBearer(req) {
  const header = req.get('authorization') ?? ''
  const [scheme, token] = header.split(' ')
  return scheme?.toLowerCase() === 'bearer' && token ? token : null
}

/** Loads the user for a token. Throws 401/403 when the token or the account is not usable. */
async function userFromToken(token) {
  let payload
  try {
    payload = verifyToken(token)
  } catch (err) {
    throw AppError.unauthorized(err.name === 'TokenExpiredError' ? 'Your session has expired. Log in again.' : 'Log in to continue.')
  }

  const user = await User.findById(payload.sub)
  // The account may have been deleted since the token was issued.
  if (!user) throw AppError.unauthorized('Log in to continue.')

  let vendor = null
  if (user.role === 'vendor') {
    // Checked on every request, so suspending a business locks its representative out at once.
    vendor = await Vendor.findById(user.vendorId)
    if (!vendor || vendor.accountStatus !== 'active') {
      throw AppError.forbidden('This business account is not active. Contact mall management.')
    }
  }
  return { user, vendor }
}

export async function requireAuth(req, res, next) {
  const token = readBearer(req)
  if (!token) throw AppError.unauthorized()
  const { user, vendor } = await userFromToken(token)
  req.user = user
  req.vendor = vendor
  next()
}

/** Like requireAuth, but lets guests through (req.user stays undefined). An invalid token is still rejected. */
export async function optionalAuth(req, res, next) {
  const token = readBearer(req)
  if (token) {
    const { user, vendor } = await userFromToken(token)
    req.user = user
    req.vendor = vendor
  }
  next()
}

/** Use after requireAuth. Allows only the listed roles. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(AppError.unauthorized())
    if (!roles.includes(req.user.role)) return next(AppError.forbidden())
    next()
  }
}

/** Use after requireAuth. Visitors with a club assigned by an admin (club representatives). */
export function requireClubRep(req, res, next) {
  if (!req.user) return next(AppError.unauthorized())
  if (req.user.role !== 'visitor' || !req.user.club) {
    return next(AppError.forbidden('You do not have club representative permission. An administrator must assign it first.'))
  }
  next()
}
