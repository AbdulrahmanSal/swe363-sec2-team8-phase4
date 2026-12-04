/**
 * Request validation with Zod schemas.
 *
 *   router.post('/register', validate({ body: registerSchema }), controller.register)
 *
 * Each part (body, params, query) is parsed with its schema. On success the cleaned value
 * (trimmed strings, converted numbers, unknown keys removed) is stored on req.valid.body etc.
 * On failure the request stops with 400 and one message per field:
 *   { "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "email": "Enter a valid email address." } } }
 */
import { AppError } from '../utils/AppError.js'

/** Turns Zod issues into { 'field.path': 'first message for it' }. Problems with no field use 'form'. */
export function issuesToFields(issues) {
  const fields = {}
  for (const issue of issues) {
    const key = issue.path.length ? issue.path.join('.') : 'form'
    if (!fields[key]) fields[key] = issue.message
  }
  return fields
}

export function validate(schemas) {
  return (req, res, next) => {
    const valid = {}
    const fields = {}
    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part]
      if (!schema) continue
      const result = schema.safeParse(req[part] ?? {})
      if (result.success) valid[part] = result.data
      else Object.assign(fields, issuesToFields(result.error.issues))
    }
    if (Object.keys(fields).length) {
      return next(AppError.badRequest('Some fields are missing or not valid.', fields))
    }
    req.valid = valid
    next()
  }
}
