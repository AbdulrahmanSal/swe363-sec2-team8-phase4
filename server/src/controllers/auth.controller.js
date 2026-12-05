/**
 * /api/auth — AUTH01 register, AUTH02 login, AUTH03 profile and password.
 * Bodies are already validated by the routes (req.valid.body).
 */
import bcrypt from 'bcryptjs'
import { User, Vendor, logActivity } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { signToken } from '../utils/token.js'

const GENERIC_LOGIN_ERROR = 'The email or password is incorrect.'
// Compared against when the email does not exist, so a missing account takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10)

/** The user as JSON, plus their business for vendor representatives. */
function profile(user, vendor) {
  const json = user.toJSON()
  if (vendor) json.vendor = { id: String(vendor._id), name: vendor.name, type: vendor.type, accountStatus: vendor.accountStatus }
  return json
}

/** POST /api/auth/register — creates a visitor account. Vendor and admin accounts are never created here. */
export async function register(req, res) {
  const { name, email, password } = req.valid.body
  if (await User.exists({ email })) {
    throw AppError.conflict('An account with this email already exists.', { email: 'An account with this email already exists. Log in instead.' })
  }
  const user = await User.create({ name, email, passwordHash: await User.hashPassword(password), role: 'visitor', club: '' })
  await logActivity(`New visitor account: ${user.name}`, user.name)
  res.status(201).json({ token: signToken(user), user: profile(user) })
}

/** POST /api/auth/login */
export async function login(req, res) {
  const { email, password } = req.valid.body
  const user = await User.findOne({ email }).select('+passwordHash')
  const ok = user ? await user.checkPassword(password) : await bcrypt.compare(password, DUMMY_HASH)
  // Same message for an unknown email and a wrong password, so accounts cannot be discovered.
  if (!user || !ok) throw new AppError(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERROR)

  let vendor = null
  if (user.role === 'vendor') {
    vendor = await Vendor.findById(user.vendorId)
    if (!vendor || vendor.accountStatus !== 'active') {
      const why = vendor?.accountStatus === 'pending' ? 'is waiting for administrator approval' : 'is not active'
      throw AppError.forbidden(`This business account ${why}. Contact mall management.`)
    }
  }
  res.json({ token: signToken(user), user: profile(user, vendor) })
}

/** GET /api/auth/me — who is logged in (the front end calls this on page load). */
export async function me(req, res) {
  res.json({ user: profile(req.user, req.vendor) })
}

/** PATCH /api/auth/me — change the display name. Email, role and club cannot be changed here. */
export async function updateMe(req, res) {
  req.user.name = req.valid.body.name
  await req.user.save()
  res.json({ user: profile(req.user, req.vendor) })
}

/** PATCH /api/auth/me/password — needs the current password. */
export async function changePassword(req, res) {
  const { current, password } = req.valid.body
  const user = await User.findById(req.user._id).select('+passwordHash')
  if (!(await user.checkPassword(current))) {
    throw AppError.badRequest('The current password is incorrect.', { current: 'The current password is incorrect.' })
  }
  user.passwordHash = await User.hashPassword(password)
  await user.save()
  res.json({ message: 'Password changed.' })
}
