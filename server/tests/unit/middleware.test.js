// Middleware and validation tests that need no database.
import { describe, it, expect, vi } from 'vitest'
import mongoose from 'mongoose'
import express from 'express'
import request from 'supertest'
import { z } from 'zod'
import { validate, issuesToFields } from '../../src/middleware/validate.js'
import { errorHandler, notFound } from '../../src/middleware/errorHandler.js'
import { requireRole, requireClubRep } from '../../src/middleware/auth.js'
import { AppError } from '../../src/utils/AppError.js'
import { signToken, verifyToken } from '../../src/utils/token.js'
import { registerSchema, changePasswordSchema } from '../../src/validators/auth.schemas.js'
import { createApp } from '../../src/app.js'

/** A tiny app with one route, so the middleware can be tested through real HTTP. */
function appWith(...handlers) {
  const app = express()
  app.use(express.json())
  app.post('/t', ...handlers)
  app.use(notFound)
  app.use(errorHandler)
  return app
}

describe('validate()', () => {
  const schema = z.object({ name: z.string().trim().min(1, 'Enter the name.'), qty: z.coerce.number().int().min(1, 'At least 1.') })

  it('passes cleaned values on req.valid', async () => {
    const app = appWith(validate({ body: schema }), (req, res) => res.json(req.valid.body))
    const res = await request(app).post('/t').send({ name: '  Ali  ', qty: '2', extra: 'dropped' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ name: 'Ali', qty: 2 })
  })

  it('returns 400 with one message per field', async () => {
    const app = appWith(validate({ body: schema }), (req, res) => res.json({}))
    const res = await request(app).post('/t').send({ name: ' ', qty: 0 })
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Some fields are missing or not valid.',
      fields: { name: 'Enter the name.', qty: 'At least 1.' },
    })
  })

  it('maps nested paths and form-level issues', () => {
    expect(issuesToFields([{ path: ['items', 0, 'qty'], message: 'm1' }, { path: [], message: 'm2' }])).toEqual({ 'items.0.qty': 'm1', form: 'm2' })
  })
})

describe('errorHandler', () => {
  const throwing = (err) => appWith(() => { throw err })

  it('uses the status and fields of an AppError', async () => {
    const res = await request(throwing(AppError.conflict('Taken.', { email: 'In use.' }))).post('/t')
    expect(res.status).toBe(409)
    expect(res.body.error).toEqual({ code: 'CONFLICT', message: 'Taken.', fields: { email: 'In use.' } })
  })

  it('turns Mongoose validation errors into 400 field errors', async () => {
    const err = new mongoose.Error.ValidationError()
    err.addError('price', new mongoose.Error.ValidatorError({ message: 'The price cannot be negative.', path: 'price' }))
    const res = await request(throwing(err)).post('/t')
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ price: 'The price cannot be negative.' })
  })

  it('turns a bad id (CastError) into 400', async () => {
    const res = await request(throwing(new mongoose.Error.CastError('ObjectId', 'abc', 'vendorId'))).post('/t')
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ vendorId: 'This value is not valid.' })
  })

  it('turns a duplicate key into 409', async () => {
    const res = await request(throwing(Object.assign(new Error('E11000'), { code: 11000, keyPattern: { email: 1 } }))).post('/t')
    expect(res.status).toBe(409)
    expect(res.body.error.fields).toEqual({ email: 'This value is already in use.' })
  })

  it('turns a concurrent save (VersionError) into 409', async () => {
    const res = await request(throwing(new mongoose.Error.VersionError({ _doc: { _id: 'x' } }, 1, ['status']))).post('/t')
    expect(res.status).toBe(409)
  })

  it('hides unexpected errors behind a generic 500', async () => {
    const res = await request(throwing(new Error('database password is xyz'))).post('/t')
    expect(res.status).toBe(500)
    expect(res.body.error.code).toBe('INTERNAL_ERROR')
    expect(JSON.stringify(res.body)).not.toContain('password is xyz')
  })

  it('rejects malformed JSON with 400', async () => {
    const res = await request(appWith((req, res) => res.json({}))).post('/t').set('Content-Type', 'application/json').send('{bad')
    expect(res.status).toBe(400)
  })

  it('answers unknown API routes with 404 JSON', async () => {
    const res = await request(createApp()).get('/api/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})

describe('auth middleware without a database', () => {
  it('requires a bearer token', async () => {
    const res = await request(createApp()).get('/api/auth/me')
    expect(res.status).toBe(401)
  })

  it('rejects a forged or malformed token', async () => {
    const res = await request(createApp()).get('/api/auth/me').set('Authorization', 'Bearer not.a.token')
    expect(res.status).toBe(401)
  })

  it('signs tokens that carry only id and role', () => {
    const payload = verifyToken(signToken({ _id: '507f1f77bcf86cd799439011', role: 'vendor' }))
    expect(payload.sub).toBe('507f1f77bcf86cd799439011')
    expect(payload.role).toBe('vendor')
    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'role', 'sub'])
  })

  it('requireRole lets only the listed roles through', () => {
    const next = vi.fn()
    requireRole('vendor', 'admin')({ user: { role: 'visitor' } }, {}, next)
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 })
    requireRole('vendor', 'admin')({ user: { role: 'admin' } }, {}, next)
    expect(next.mock.calls[1]).toEqual([])
  })

  it('requireClubRep needs a visitor with a club', () => {
    const next = vi.fn()
    requireClubRep({ user: { role: 'visitor', club: '' } }, {}, next)
    requireClubRep({ user: { role: 'visitor', club: 'Computing Club' } }, {}, next)
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 })
    expect(next.mock.calls[1]).toEqual([])
  })
})

describe('auth schemas (same rules as the Phase 4 forms)', () => {
  it('checks password strength and confirmation', () => {
    const r = registerSchema.safeParse({ name: 'A', email: 'A@Kfupm.edu.sa ', password: 'letters-only', confirm: 'x' })
    expect(r.success).toBe(false)
    expect(issuesToFields(r.error.issues)).toEqual({
      password: 'Include at least one letter and one number.',
      confirm: 'The passwords do not match.',
    })
  })

  it('normalises the email', () => {
    const r = registerSchema.parse({ name: ' Ali ', email: ' Ali@KFUPM.edu.sa ', password: 'abcdefg1', confirm: 'abcdefg1' })
    expect(r).toMatchObject({ name: 'Ali', email: 'ali@kfupm.edu.sa' })
  })

  it('refuses a new password equal to the current one', () => {
    const r = changePasswordSchema.safeParse({ current: 'abcdefg1', password: 'abcdefg1', confirm: 'abcdefg1' })
    expect(issuesToFields(r.error.issues)).toEqual({ password: 'Choose a password different from the current one.' })
  })
})
