/** supertest helpers: an app instance and a quick login for the demo accounts. */
import request from 'supertest'
import { createApp } from '../../src/app.js'

export const app = createApp()
export const api = () => request(app)

export const DEMO_PASSWORD = 'Demo1234'

/** Logs in a demo account and returns { token, user, auth } where auth is the header object. */
export async function login(email, password = DEMO_PASSWORD) {
  const res = await api().post('/api/auth/login').send({ email, password })
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`)
  return { token: res.body.token, user: res.body.user, auth: { Authorization: `Bearer ${res.body.token}` } }
}
