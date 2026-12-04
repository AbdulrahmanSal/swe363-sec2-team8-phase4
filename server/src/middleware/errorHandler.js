/**
 * The last two middlewares in the app.
 * notFound: any /api path that no router handled → 404.
 * errorHandler: every thrown error ends here and becomes one JSON shape:
 *   { "error": { "code": "...", "message": "...", "fields"?: { field: message } } }
 * Express 5 forwards errors from async handlers automatically, so routes can simply `throw`.
 */
import mongoose from 'mongoose'
import { AppError } from '../utils/AppError.js'
import { env } from '../config/env.js'

export function notFound(req, res, next) {
  next(AppError.notFound(`No API route for ${req.method} ${req.originalUrl}.`))
}

/** Converts known library errors to AppError; anything else becomes a 500. */
function toAppError(err) {
  if (err instanceof AppError) return err

  // Mongoose schema validation (a model rule failed when saving).
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]))
    return AppError.badRequest('Some fields are missing or not valid.', fields)
  }
  // A value of the wrong type for the field, usually a malformed id in the URL.
  if (err instanceof mongoose.Error.CastError) {
    return AppError.badRequest(`Invalid value for ${err.path}.`, { [err.path]: 'This value is not valid.' })
  }
  // Someone else saved the same record after we loaded it (optimistic concurrency).
  if (err instanceof mongoose.Error.VersionError) {
    return AppError.conflict('This record was just changed by someone else. Reload it and try again.')
  }
  // Unique index violation, e.g. an email that is already registered.
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? err.keyValue ?? {}).at(-1) ?? 'form'
    return AppError.conflict('This record already exists.', { [field]: 'This value is already in use.' })
  }
  // express.json() could not parse the body.
  if (err?.type === 'entity.parse.failed') return AppError.badRequest('The request body is not valid JSON.')
  if (err?.type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.')

  const unexpected = new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on the server. Try again later.')
  unexpected.original = err
  return unexpected
}

// Express recognises error handlers by their four parameters, so `next` must stay even if unused.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const appError = toAppError(err)
  if (appError.status >= 500 && !env.isTest) console.error(appError.original ?? err)

  const body = { code: appError.code, message: appError.message }
  if (appError.fields) body.fields = appError.fields
  // In development also return the real reason for a 500, to speed up debugging.
  if (appError.status >= 500 && !env.isProduction && appError.original) body.detail = appError.original.message

  res.status(appError.status).json({ error: body })
}
