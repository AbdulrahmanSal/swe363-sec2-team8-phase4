// /api/auth against a real (in-memory) MongoDB with the Phase 4 demo data.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { User, Vendor } from '../../src/models/index.js'

beforeAll(connectTestDB)
afterAll(closeTestDB)
beforeEach(resetData)

describe('GET /api/health', () => {
  it('reports the database as connected', async () => {
    const res = await api().get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok', database: 'connected' })
  })
})

describe('POST /api/auth/register', () => {
  const body = { name: 'New Student', email: 'New.Student@KFUPM.edu.sa', password: 'Secret123', confirm: 'Secret123' }

  it('creates a visitor, hashes the password and returns a token', async () => {
    const res = await api().post('/api/auth/register').send(body)
    expect(res.status).toBe(201)
    expect(res.body.token).toEqual(expect.any(String))
    expect(res.body.user).toMatchObject({ name: 'New Student', email: 'new.student@kfupm.edu.sa', role: 'visitor', club: '' })
    expect(res.body.user.passwordHash).toBeUndefined()

    const stored = await User.findOne({ email: 'new.student@kfupm.edu.sa' }).select('+passwordHash')
    expect(stored.passwordHash).not.toBe('Secret123')
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/)
  })

  it('ignores a role sent by the client', async () => {
    const res = await api().post('/api/auth/register').send({ ...body, role: 'admin' })
    expect(res.status).toBe(201)
    expect(res.body.user.role).toBe('visitor')
  })

  it('refuses an email that is already registered (any letter case)', async () => {
    const res = await api().post('/api/auth/register').send({ ...body, email: 'VISITOR@demo.test' })
    expect(res.status).toBe(409)
    expect(res.body.error.fields.email).toMatch(/already exists/)
  })

  it('returns field errors for invalid input', async () => {
    const res = await api().post('/api/auth/register').send({ name: '', email: 'x', password: 'short', confirm: '' })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['confirm', 'email', 'name', 'password'])
  })
})

describe('POST /api/auth/login', () => {
  it('logs in a demo visitor', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'visitor@demo.test', password: 'Demo1234' })
    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ name: 'Ahmed Al Omar', role: 'visitor' })
  })

  it('includes the business for vendor representatives', async () => {
    const { user } = await login('v3@demo.test')
    expect(user.role).toBe('vendor')
    expect(user.vendor).toMatchObject({ name: 'Campus Barber', type: 'barber', accountStatus: 'active' })
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await api().post('/api/auth/login').send({ email: 'visitor@demo.test', password: 'Wrong1234' })
    const unknown = await api().post('/api/auth/login').send({ email: 'nobody@demo.test', password: 'Demo1234' })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrong.body).toEqual(unknown.body)
  })

  it('blocks vendors whose business is pending or suspended', async () => {
    const pending = await api().post('/api/auth/login').send({ email: 'v6@demo.test', password: 'Demo1234' })
    const suspended = await api().post('/api/auth/login').send({ email: 'v7@demo.test', password: 'Demo1234' })
    expect(pending.status).toBe(403)
    expect(pending.body.error.message).toMatch(/waiting for administrator approval/)
    expect(suspended.status).toBe(403)
    expect(suspended.body.error.message).toMatch(/not active/)
  })
})

describe('/api/auth/me', () => {
  it('returns the logged-in user', async () => {
    const { auth } = await login('club@demo.test')
    const res = await api().get('/api/auth/me').set(auth)
    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ email: 'club@demo.test', club: 'Computing Club' })
  })

  it('locks out a vendor as soon as the business is suspended', async () => {
    const { auth, user } = await login('v1@demo.test')
    await Vendor.updateOne({ _id: user.vendor.id }, { accountStatus: 'suspended' })
    const res = await api().get('/api/auth/me').set(auth)
    expect(res.status).toBe(403)
  })

  it('rejects the token of a deleted account', async () => {
    const { auth, user } = await login('visitor@demo.test')
    await User.deleteOne({ _id: user.id })
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(401)
  })

  it('changes the name but not the role or email', async () => {
    const { auth } = await login('visitor@demo.test')
    const res = await api().patch('/api/auth/me').set(auth).send({ name: '  Ahmed O.  ', role: 'admin', email: 'x@y.z' })
    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ name: 'Ahmed O.', role: 'visitor', email: 'visitor@demo.test' })
  })

  it('changes the password only with the current one', async () => {
    const { auth } = await login('visitor@demo.test')
    const wrong = await api().patch('/api/auth/me/password').set(auth).send({ current: 'Nope1234', password: 'NewPass123', confirm: 'NewPass123' })
    expect(wrong.status).toBe(400)
    expect(wrong.body.error.fields.current).toBeDefined()

    const ok = await api().patch('/api/auth/me/password').set(auth).send({ current: 'Demo1234', password: 'NewPass123', confirm: 'NewPass123' })
    expect(ok.status).toBe(200)
    await expect(login('visitor@demo.test')).rejects.toThrow()
    await expect(login('visitor@demo.test', 'NewPass123')).resolves.toMatchObject({ token: expect.any(String) })
  })
})
