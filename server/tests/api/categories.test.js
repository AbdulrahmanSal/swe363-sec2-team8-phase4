// /api/admin/categories against a real (in-memory) MongoDB with the Phase 4 demo data.
// Demo categories: Restaurants (4 vendors, including pending and suspended ones), Barbershops (1),
// Laundry (1), Stores (1).
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectTestDB, closeTestDB, resetData } from '../helpers/db.js'
import { api, login } from '../helpers/api.js'
import { Activity, Category, Vendor } from '../../src/models/index.js'

let admin, vendor, visitor

const idOf = async (name) => String((await Category.findOne({ name }))._id)
const logged = (text) => Activity.exists({ text })

beforeAll(connectTestDB)
afterAll(closeTestDB)

beforeEach(async () => {
  await resetData()
  ;[admin, vendor, visitor] = await Promise.all(['admin@demo.test', 'v1@demo.test', 'visitor@demo.test'].map((e) => login(e)))
})

describe('access', () => {
  it('is for administrators only', async () => {
    expect((await api().get('/api/admin/categories')).status).toBe(401)
    expect((await api().get('/api/admin/categories').set(vendor.auth)).status).toBe(403)
    expect((await api().post('/api/admin/categories').set(visitor.auth).send({ name: 'Books' })).status).toBe(403)
    expect(await Category.exists({ name: 'Books' })).toBeNull()
  })
})

describe('GET /api/admin/categories', () => {
  it('lists every category by name with its vendor count', async () => {
    const res = await api().get('/api/admin/categories').set(admin.auth)
    expect(res.status).toBe(200)
    expect(res.body.categories.map(({ name, vendorCount }) => [name, vendorCount])).toEqual([
      ['Barbershops', 1],
      ['Laundry', 1],
      ['Restaurants', 4],
      ['Stores', 1],
    ])
    expect(res.body.categories[0].id).toMatch(/^[a-f\d]{24}$/)
  })
})

describe('POST /api/admin/categories', () => {
  it('adds a category and logs it', async () => {
    const res = await api().post('/api/admin/categories').set(admin.auth).send({ name: '  Books  ' })
    expect(res.status).toBe(201)
    expect(res.body.category).toMatchObject({ name: 'Books', vendorCount: 0 })
    expect(await logged('Category added: Books')).toBeTruthy()
  })

  it('refuses a duplicate name, ignoring case (409)', async () => {
    const res = await api().post('/api/admin/categories').set(admin.auth).send({ name: 'stores' })
    expect(res.status).toBe(409)
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      fields: { name: 'A category with this name already exists.' },
    })
    expect(await Category.countDocuments()).toBe(4)
  })

  it('needs a name', async () => {
    const res = await api().post('/api/admin/categories').set(admin.auth).send({ name: '   ' })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toEqual({ name: 'Category name is required.' })
    const long = await api().post('/api/admin/categories').set(admin.auth).send({ name: 'x'.repeat(51) })
    expect(long.body.error.fields.name).toBe('Keep the category name under 50 characters.')
  })
})

describe('PATCH /api/admin/categories/:id', () => {
  it('renames a category; its vendors follow because they point at the id', async () => {
    const id = await idOf('Stores')
    const res = await api().patch(`/api/admin/categories/${id}`).set(admin.auth).send({ name: 'Shops' })
    expect(res.status).toBe(200)
    expect(res.body.category).toEqual({ id, name: 'Shops', vendorCount: 1 })
    expect(await logged('Category renamed: Stores → Shops')).toBeTruthy()

    const essentials = await Vendor.findOne({ name: 'Campus Essentials' })
    expect(String(essentials.categoryId)).toBe(id)
  })

  it('allows changing only the letter case of the same category', async () => {
    const id = await idOf('Laundry')
    const res = await api().patch(`/api/admin/categories/${id}`).set(admin.auth).send({ name: 'LAUNDRY' })
    expect(res.status).toBe(200)
    expect(res.body.category.name).toBe('LAUNDRY')
  })

  it("refuses another category's name, ignoring case (409)", async () => {
    const id = await idOf('Laundry')
    const res = await api().patch(`/api/admin/categories/${id}`).set(admin.auth).send({ name: 'restaurants' })
    expect(res.status).toBe(409)
    expect(res.body.error.fields).toEqual({ name: 'A category with this name already exists.' })
    expect(await Category.exists({ name: 'Laundry' })).toBeTruthy()
  })

  it('returns 404 for an unknown category and 400 for a malformed id', async () => {
    expect((await api().patch('/api/admin/categories/000000000000000000000000').set(admin.auth).send({ name: 'X' })).status).toBe(404)
    expect((await api().patch('/api/admin/categories/c1').set(admin.auth).send({ name: 'X' })).status).toBe(400)
  })
})

describe('DELETE /api/admin/categories/:id', () => {
  it('removes a category no vendor uses', async () => {
    const created = await api().post('/api/admin/categories').set(admin.auth).send({ name: 'Books' })
    const res = await api().delete(`/api/admin/categories/${created.body.category.id}`).set(admin.auth)
    expect(res.status).toBe(204)
    expect(await Category.exists({ name: 'Books' })).toBeNull()
    expect(await logged('Category removed: Books')).toBeTruthy()
  })

  it('is blocked while a vendor uses it (422), counting pending and suspended vendors too', async () => {
    const id = await idOf('Restaurants')
    const res = await api().delete(`/api/admin/categories/${id}`).set(admin.auth)
    expect(res.status).toBe(422)
    expect(res.body.error.message).toBe(
      'Restaurants cannot be removed while 4 vendors use it. Move those vendors to another category first.',
    )

    const single = await api().delete(`/api/admin/categories/${await idOf('Stores')}`).set(admin.auth)
    expect(single.body.error.message).toMatch(/while 1 vendor uses it/)
    expect(await Category.countDocuments()).toBe(4)
  })

  it('can remove it once the last vendor moved to another category', async () => {
    const stores = await idOf('Stores')
    await Vendor.updateOne({ name: 'Campus Essentials' }, { categoryId: await idOf('Restaurants') })
    expect((await api().delete(`/api/admin/categories/${stores}`).set(admin.auth)).status).toBe(204)
  })

  it('returns 404 for an unknown category', async () => {
    expect((await api().delete('/api/admin/categories/000000000000000000000000').set(admin.auth)).status).toBe(404)
  })
})
