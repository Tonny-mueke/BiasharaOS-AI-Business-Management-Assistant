// These tests need a real MySQL database whose name ends in _test.
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { pool } from '../../config/db.js'
import { config } from '../../config/env.js'
import { migrate } from '../../database/migrate.js'
import { SESSION_COOKIE } from '../../middleware/auth.js'
import { createBusiness } from '../../modules/businesses/businesses.service.js'

const app = createApp({ authLimit: 1000 })
const password = 'a-good-password'

const shop = {
  name: 'Bahari Mart',
  category: 'retail',
  phone: '0712 345 678',
  location: 'Nyali, Mombasa',
}

async function signUp(email) {
  const agent = request.agent(app) // keeps cookies between requests
  const res = await agent
    .post('/api/auth/register')
    .send({ fullName: 'Test Person', email, password, acceptTerms: true })
  expect(res.status).toBe(201)
  return { agent, userId: res.body.data.userId }
}

async function ownerWithBusiness(email, changes = {}) {
  const owner = await signUp(email)
  const res = await owner.agent.post('/api/businesses').send({ ...shop, ...changes })
  expect(res.status).toBe(201)
  return { ...owner, business: res.body.data }
}

const count = async (table) => (await pool.query(`SELECT COUNT(*) AS n FROM ${table}`))[0][0].n

beforeAll(async () => {
  if (!config.db.database.endsWith('_test')) {
    throw new Error('Refusing to run: the test database name must end in _test.')
  }
  await migrate(pool)
})

beforeEach(async () => {
  for (const table of [
    'items',
    'item_categories',
    'audit_logs',
    'business_modules',
    'business_settings',
    'business_memberships',
    'businesses',
    'platform_admins',
    'users',
  ]) {
    await pool.query(`DELETE FROM ${table}`)
  }
  await pool.query("DELETE FROM business_categories WHERE category_key LIKE 'test%'")
})

afterAll(() => pool.end())

describe('authentication', () => {
  it('registers a user and stores only a password hash', async () => {
    const { agent } = await signUp('a@example.com')
    const [[row]] = await pool.query('SELECT password_hash FROM users')
    expect(row.password_hash).not.toBe(password)
    expect(row.password_hash.startsWith('$2')).toBe(true)

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(JSON.stringify(me.body)).not.toMatch(/password|\$2/)
    expect(me.body.data.user.isPlatformAdmin).toBe(false)
  })

  it('sets an HttpOnly, SameSite cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Test Person', email: 'c@example.com', password, acceptTerms: true })
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/)
    expect(res.headers['set-cookie'][0]).toMatch(/SameSite=Lax/)
  })

  it('rejects a duplicate email, whatever the capitals', async () => {
    await signUp('a@example.com')
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Other', email: 'A@EXAMPLE.COM', password, acceptTerms: true })
    expect(res.status).toBe(409)
  })

  it('logs in with the right password only', async () => {
    await signUp('a@example.com')
    const good = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password })
    expect(good.status).toBe(200)
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'wrong-password' })
    expect(bad.status).toBe(401)
  })

  it('rejects missing and forged tokens', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401)
    const forged = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE}=not.a.token`)
    expect(forged.status).toBe(401)
  })

  it('makes an old token useless after logout', async () => {
    await signUp('a@example.com')
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password })
    const cookie = login.headers['set-cookie'][0].split(';')[0]
    await request(app).post('/api/auth/logout').set('Cookie', cookie)
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401)
  })

  it('blocks changes requested from another website', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://evil.example')
      .send({ email: 'a@example.com', password })
    expect(res.status).toBe(403)
  })

  it('limits repeated login attempts', async () => {
    const strict = createApp({ authLimit: 2 })
    const attempt = () =>
      request(strict).post('/api/auth/login').send({ email: 'x@example.com', password })
    await attempt()
    await attempt()
    expect((await attempt()).status).toBe(429)
  })
})

describe('businesses and tenant isolation', () => {
  it('creates the owner membership and category settings', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    expect(business.modules).toContain('inventory')
    const mine = await agent.get('/api/businesses')
    expect(mine.body.data).toHaveLength(1)
    expect(mine.body.data[0].role).toBe('owner')
  })

  it('does not give a salon inventory', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com', { category: 'salon' })
    expect(business.modules).not.toContain('inventory')
    const res = await agent
      .put(`/api/businesses/${business.id}/settings`)
      .send({ inventoryEnabled: true, timezone: 'Africa/Nairobi' })
    expect(res.status).toBe(400)
  })

  it('stops Business A from reading or changing Business B', async () => {
    const a = await ownerWithBusiness('a@example.com')
    const b = await ownerWithBusiness('b@example.com', { name: 'Pwani Salon' })
    const url = `/api/businesses/${b.business.id}`
    const profile = { name: 'Taken over', phone: '0700 000 000', location: 'x town' }

    expect((await a.agent.get(url)).status).toBe(404)
    expect((await a.agent.get(`${url}/settings`)).status).toBe(404)
    expect((await a.agent.put(url).send(profile)).status).toBe(404)
    expect(
      (await a.agent.put(`${url}/settings`).send({ inventoryEnabled: false, timezone: 'UTC' }))
        .status,
    ).toBe(404)
    // Slipping an ID into the body does not help either.
    expect(
      (await a.agent.put(`/api/businesses/${a.business.id}`).send({ ...profile, id: b.business.id }))
        .status,
    ).toBe(400)

    expect((await b.agent.get(url)).body.data.name).toBe('Pwani Salon')
  })

  it('keeps staff out of owner-only settings', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const staff = await signUp('staff@example.com')
    await pool.execute(
      "INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, 'cashier')",
      [owner.business.id, staff.userId],
    )
    const url = `/api/businesses/${owner.business.id}`
    expect((await staff.agent.get(url)).status).toBe(200)
    expect((await staff.agent.get(`${url}/settings`)).status).toBe(403)
  })

  it('blocks access to a suspended business', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    await pool.execute("UPDATE businesses SET status = 'suspended' WHERE id = ?", [business.id])
    expect((await agent.get(`/api/businesses/${business.id}`)).status).toBe(403)
  })

  it('saves nothing if creating a business fails part-way', async () => {
    // A user that does not exist makes the membership insert fail.
    await expect(createBusiness(999999, { ...shop, currency: 'KES' })).rejects.toThrow()
    expect(await count('businesses')).toBe(0)
  })
})

describe('platform administration', () => {
  it('is closed to ordinary users and visitors', async () => {
    const { agent } = await ownerWithBusiness('a@example.com')
    expect((await agent.get('/api/admin/businesses')).status).toBe(403)
    expect((await request(app).get('/api/admin/businesses')).status).toBe(401)
  })

  it('lets an administrator list businesses without owning them', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const admin = await signUp('admin@example.com')
    await pool.execute('INSERT INTO platform_admins (user_id) VALUES (?)', [admin.userId])

    const list = await admin.agent.get('/api/admin/businesses')
    expect(list.status).toBe(200)
    expect(list.body.data.items).toHaveLength(1)
    // Being an administrator does not open the business itself.
    expect((await admin.agent.get(`/api/businesses/${owner.business.id}`)).status).toBe(404)
  })
})

async function adminAgent() {
  const admin = await signUp('admin@example.com')
  await pool.execute('INSERT INTO platform_admins (user_id) VALUES (?)', [admin.userId])
  return admin.agent
}

describe('administration actions', () => {
  it('shows real counts, searches and filters', async () => {
    await ownerWithBusiness('a@example.com')
    await ownerWithBusiness('b@example.com', { name: 'Pwani Salon', category: 'salon' })
    const admin = await adminAgent()

    const dashboard = await admin.get('/api/admin/dashboard')
    expect(dashboard.body.data.businesses).toMatchObject({ total: 2, active: 2, suspended: 0 })

    const found = await admin.get('/api/admin/businesses?search=pwani')
    expect(found.body.data.items.map((b) => b.name)).toEqual(['Pwani Salon'])
    const salons = await admin.get('/api/admin/businesses?category=salon')
    expect(salons.body.data.total).toBe(1)
    // A % typed into search is treated as text, not as "match everything".
    expect((await admin.get('/api/admin/businesses?search=%25')).body.data.total).toBe(0)
  })

  it('suspends with a reason, records it, and can reactivate', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const admin = await adminAgent()
    const url = `/api/admin/businesses/${owner.business.id}`

    expect((await admin.patch(`${url}/status`).send({ status: 'suspended' })).status).toBe(400)
    const done = await admin
      .patch(`${url}/status`)
      .send({ status: 'suspended', reason: 'Checking details' })
    expect(done.status).toBe(200)
    expect(done.body.data.history[0].action).toBe('business.status_changed')
    expect((await owner.agent.get(`/api/businesses/${owner.business.id}`)).status).toBe(403)

    await admin.patch(`${url}/status`).send({ status: 'active' })
    expect((await owner.agent.get(`/api/businesses/${owner.business.id}`)).status).toBe(200)
  })

  it('refuses status changes from an owner', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const res = await owner.agent
      .patch(`/api/admin/businesses/${owner.business.id}/status`)
      .send({ status: 'inactive', reason: 'trying' })
    expect(res.status).toBe(403)
  })

  it('creates a business for a registered owner', async () => {
    const owner = await signUp('a@example.com')
    const admin = await adminAgent()
    const res = await admin
      .post('/api/admin/businesses')
      .send({ ...shop, ownerEmail: 'a@example.com' })
    expect(res.status).toBe(201)
    expect((await owner.agent.get('/api/businesses')).body.data[0].role).toBe('owner')
    expect((await admin.get('/api/businesses')).body.data).toHaveLength(0)
  })

  it('manages categories, and hidden ones cannot be chosen', async () => {
    const admin = await adminAgent()
    const category = {
      label: 'Test bakery',
      sells: 'products',
      inventoryEnabled: true,
      itemLabel: 'Baked goods',
      active: true,
    }
    const made = await admin.post('/api/admin/categories').send({ key: 'test_bakery', ...category })
    expect(made.status).toBe(201)

    const owner = await ownerWithBusiness('a@example.com', { category: 'test_bakery' })
    expect(owner.business.itemLabel).toBe('Baked goods')

    await admin.put('/api/admin/categories/test_bakery').send({ ...category, active: false })
    const res = await owner.agent.post('/api/businesses').send({ ...shop, category: 'test_bakery' })
    expect(res.status).toBe(400)
  })
})

describe('profile', () => {
  it('changes the password and ends the old session', async () => {
    const { agent } = await signUp('a@example.com')
    const wrong = await agent
      .put('/api/auth/password')
      .send({ currentPassword: 'not-it-at-all', newPassword: 'another-good-one' })
    expect(wrong.status).toBe(400)

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password })
    const oldCookie = login.headers['set-cookie'][0].split(';')[0]

    const changed = await agent
      .put('/api/auth/password')
      .send({ currentPassword: password, newPassword: 'another-good-one' })
    expect(changed.status).toBe(200)
    expect((await agent.get('/api/auth/me')).status).toBe(200)
    expect((await request(app).get('/api/auth/me').set('Cookie', oldCookie)).status).toBe(401)
  })
})

describe('products and services', () => {
  const sugar = { type: 'product', name: 'Sugar 1kg', sku: 'SUG-1', sellingPrice: '210.50', purchaseCost: '180', quantity: 10, reorderLevel: 5 }
  const base = (b) => `/api/businesses/${b.id}/items`

  async function staffMember(owner, role) {
    const staff = await signUp(`${role}@example.com`)
    await pool.execute('INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, ?)', [
      owner.business.id,
      staff.userId,
      role,
    ])
    return staff.agent
  }

  it('creates a product and returns exact money values', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const res = await agent.post(base(business)).send(sugar)
    expect(res.status).toBe(201)
    expect(res.body.data).toMatchObject({ sellingPrice: '210.50', purchaseCost: '180.00', quantity: 10, tracksStock: true, lowStock: false })
  })

  it('rejects bad prices and quantities', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    for (const change of [{ sellingPrice: '-5' }, { sellingPrice: '10.999' }, { sellingPrice: 'abc' }, { quantity: -1 }]) {
      expect((await agent.post(base(business)).send({ ...sugar, ...change })).status).toBe(400)
    }
    expect(await count('items')).toBe(0)
  })

  it('follows the business category: a salon sells services only', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com', { category: 'salon' })
    expect((await agent.post(base(business)).send(sugar)).status).toBe(400)
    const cut = await agent.post(base(business)).send({ type: 'service', name: 'Haircut', sellingPrice: '300', durationMinutes: 30 })
    expect(cut.status).toBe(201)
    expect(cut.body.data).toMatchObject({ tracksStock: false, quantity: null })
    const stock = await agent.post(base(business)).send({ type: 'service', name: 'Shave', sellingPrice: '150', quantity: 3 })
    expect(stock.status).toBe(400)
  })

  it('does not force stock on a business without inventory', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com', { category: 'restaurant' })
    const meal = { type: 'product', name: 'Chips', sellingPrice: '250' }
    expect((await agent.post(base(business)).send({ ...meal, quantity: 5 })).status).toBe(400)
    const ok = await agent.post(base(business)).send(meal)
    expect(ok.status).toBe(201)
    expect(ok.body.data.tracksStock).toBe(false)
  })

  it('keeps SKUs unique inside one business only', async () => {
    const a = await ownerWithBusiness('a@example.com')
    const b = await ownerWithBusiness('b@example.com')
    expect((await a.agent.post(base(a.business)).send(sugar)).status).toBe(201)
    expect((await a.agent.post(base(a.business)).send(sugar)).status).toBe(409)
    expect((await b.agent.post(base(b.business)).send(sugar)).status).toBe(201)
  })

  it('stops Business A from reaching Business B items', async () => {
    const a = await ownerWithBusiness('a@example.com')
    const b = await ownerWithBusiness('b@example.com', { name: 'Pwani Shop' })
    const made = await b.agent.post(base(b.business)).send(sugar)
    const id = made.body.data.id
    const update = { name: 'Taken', sellingPrice: '1' }

    // Using the other business in the URL
    expect((await a.agent.get(`${base(b.business)}/${id}`)).status).toBe(404)
    expect((await a.agent.post(base(b.business)).send(sugar)).status).toBe(404)
    // Using my business in the URL with the other business's item id
    expect((await a.agent.get(`${base(a.business)}/${id}`)).status).toBe(404)
    expect((await a.agent.put(`${base(a.business)}/${id}`).send(update)).status).toBe(404)
    expect((await a.agent.patch(`${base(a.business)}/${id}/status`).send({ status: 'inactive' })).status).toBe(404)
    // A business id slipped into the body
    expect((await a.agent.post(base(a.business)).send({ ...sugar, business_id: b.business.id })).status).toBe(400)
    // The other business's category cannot be attached
    const category = await b.agent.post(`${base(b.business)}/categories`).send({ name: 'Groceries' })
    const mine = await a.agent.post(base(a.business)).send({ ...sugar, categoryId: category.body.data.id })
    expect(mine.status).toBe(400)

    expect((await a.agent.get(base(a.business))).body.data.total).toBe(0)
    const still = await b.agent.get(`${base(b.business)}/${id}`)
    expect(still.body.data).toMatchObject({ name: 'Sugar 1kg', status: 'active' })
  })

  it('lets a cashier look but not change, and hides purchase cost', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const made = await owner.agent.post(base(owner.business)).send(sugar)
    const cashier = await staffMember(owner, 'cashier')
    const list = await cashier.get(base(owner.business))
    expect(list.status).toBe(200)
    expect(list.body.data.items[0].sellingPrice).toBe('210.50')
    expect('purchaseCost' in list.body.data.items[0]).toBe(false)
    expect((await cashier.post(base(owner.business)).send(sugar)).status).toBe(403)
    expect((await cashier.patch(`${base(owner.business)}/${made.body.data.id}/status`).send({ status: 'inactive' })).status).toBe(403)

    const stocker = await staffMember(owner, 'inventory_manager')
    expect((await stocker.get(`${base(owner.business)}/${made.body.data.id}`)).body.data.purchaseCost).toBe('180.00')
  })

  it('searches, filters and finds low stock', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    await agent.post(base(business)).send(sugar)
    await agent.post(base(business)).send({ type: 'product', name: 'Salt', sellingPrice: '50', quantity: 2, reorderLevel: 5 })
    const names = async (q) => (await agent.get(`${base(business)}?${q}`)).body.data.items.map((i) => i.name)
    expect(await names('search=sug')).toEqual(['Sugar 1kg'])
    expect(await names('search=SUG-1')).toEqual(['Sugar 1kg'])
    expect(await names('lowStock=true')).toEqual(['Salt'])
    expect(await names('search=%25')).toEqual([])
    expect((await agent.get(`${base(business)}?type=service`)).body.data.total).toBe(0)
    const summary = await agent.get(`${base(business)}/summary`)
    expect(summary.body.data).toMatchObject({ total: 2, active: 2, products: 2, services: 0, lowStock: 1 })
  })

  it('edits an item without touching its stock, and deactivates instead of deleting', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const id = (await agent.post(base(business)).send(sugar)).body.data.id
    const url = `${base(business)}/${id}`
    const edited = await agent.put(url).send({ name: 'Sugar 2kg', sku: 'SUG-2', sellingPrice: '400', reorderLevel: 3 })
    expect(edited.body.data).toMatchObject({ name: 'Sugar 2kg', sellingPrice: '400.00', quantity: 10, reorderLevel: 3 })
    expect((await agent.put(url).send({ name: 'Sugar', sellingPrice: '400', quantity: 99 })).status).toBe(400)

    expect((await agent.patch(`${url}/status`).send({ status: 'inactive' })).body.data.status).toBe('inactive')
    expect((await agent.get(`${base(business)}?status=inactive`)).body.data.total).toBe(1)
    expect((await agent.delete(url)).status).toBe(404)
    expect(await count('items')).toBe(1)
  })

  it('manages item categories per business', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const made = await agent.post(`${base(business)}/categories`).send({ name: 'Groceries' })
    expect(made.status).toBe(201)
    expect((await agent.post(`${base(business)}/categories`).send({ name: 'Groceries' })).status).toBe(409)
    const item = await agent.post(base(business)).send({ ...sugar, categoryId: made.body.data.id })
    expect(item.body.data.categoryName).toBe('Groceries')
  })
})
