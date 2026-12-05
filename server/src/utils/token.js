/** JWT helpers. The token only carries the user id and role; everything else is read fresh from the database. */
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    algorithm: 'HS256',
  })
}

/** Returns the payload, or throws (jsonwebtoken's TokenExpiredError / JsonWebTokenError). */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
}
