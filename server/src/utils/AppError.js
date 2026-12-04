/**
 * An error we expect and want to show to the client (wrong input, missing record, no permission...).
 * Throw one from any route or service; the error handler turns it into a JSON response.
 *
 *   throw AppError.notFound('Request not found.')
 *   throw AppError.badRequest('Fix the highlighted fields.', { email: 'Enter a valid email.' })
 */
export class AppError extends Error {
  /**
   * @param {number} status  HTTP status code
   * @param {string} code    short machine-readable code, e.g. 'NOT_FOUND'
   * @param {string} message message the user can read
   * @param {Record<string,string>} [fields] per-field messages, same shape as the Phase 4 `errors` objects
   */
  constructor(status, code, message, fields) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    if (fields && Object.keys(fields).length) this.fields = fields
  }

  static badRequest(message = 'The request is not valid.', fields) {
    return new AppError(400, 'VALIDATION_ERROR', message, fields)
  }

  static unauthorized(message = 'Log in to continue.') {
    return new AppError(401, 'UNAUTHORIZED', message)
  }

  static forbidden(message = 'You do not have permission to do this.') {
    return new AppError(403, 'FORBIDDEN', message)
  }

  static notFound(message = 'The requested item could not be found.') {
    return new AppError(404, 'NOT_FOUND', message)
  }

  static conflict(message, fields) {
    return new AppError(409, 'CONFLICT', message, fields)
  }

  /** A business rule blocks the action (e.g. the vendor is closed, the status cannot change). */
  static unprocessable(message, fields) {
    return new AppError(422, 'RULE_VIOLATION', message, fields)
  }
}
