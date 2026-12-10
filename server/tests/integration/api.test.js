// These tests need a real MySQL database whose name ends in _test.
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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
  await pool.query('DROP TRIGGER IF EXISTS test_fail_movement') // left over if a test was interrupted
  await migrate(pool)
})

beforeEach(async () => {
  for (const table of [
    'sale_items',
    'sales',
    'inventory_movements',
    'expenses',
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

describe('sales', () => {
  const sugar = { type: 'product', name: 'Sugar 1kg', sellingPrice: '210.50', purchaseCost: '180', quantity: 10, reorderLevel: 2 }
  const repair = { type: 'service', name: 'Phone repair', sellingPrice: '500', purchaseCost: '100' }
  const url = (b) => `/api/businesses/${b.id}/sales`
  const itemUrl = (b) => `/api/businesses/${b.id}/items`

  // "electronics" sells products and services and keeps stock.
  async function shop(email = 'a@example.com') {
    const owner = await ownerWithBusiness(email, { category: 'electronics' })
    const make = async (item) => (await owner.agent.post(itemUrl(owner.business)).send(item)).body.data
    return { ...owner, sugar: await make(sugar), repair: await make(repair) }
  }
  const sell = (agent, b, items, extra = {}) =>
    agent.post(url(b)).send({ idempotencyKey: randomUUID(), paymentMethod: 'cash', items, ...extra })
  const stock = async (agent, b, item) => (await agent.get(`${itemUrl(b)}/${item.id}`)).body.data.quantity
  const staffMember = async (owner, role) => {
    const staff = await signUp(`${role}@example.com`)
    await pool.execute('INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, ?)', [owner.business.id, staff.userId, role])
    return staff.agent
  }

  it('calculates totals on the server, saves the lines and deducts stock', async () => {
    const s = await shop()
    const res = await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 3 }, { itemId: s.repair.id, quantity: 1 }], {
      discount: '31.50',
      paymentMethod: 'mpesa',
      paymentReference: 'QWE123',
    })
    expect(res.status).toBe(201)
    expect(res.body.data).toMatchObject({ subtotal: '1131.50', discount: '31.50', total: '1100.00', paymentMethod: 'mpesa', status: 'completed' })
    expect(res.body.data.reference).toMatch(/^SL-\d{8}-[A-Z0-9]{4}$/)
    expect(res.body.data.items.map((i) => i.lineTotal)).toEqual(['631.50', '500.00'])
    expect(res.body.data.items[0].unitCost).toBe('180.00')
    expect(await stock(s.agent, s.business, s.sugar)).toBe(7)

    const [moves] = await pool.query('SELECT movement_type, quantity_change, quantity_after FROM inventory_movements WHERE item_id = ? ORDER BY id', [s.sugar.id])
    expect(moves.map((m) => [m.movement_type, m.quantity_change, m.quantity_after])).toEqual([['opening', 10, 10], ['sale', -3, 7]])
    expect(await count('inventory_movements')).toBe(2) // the service has no stock to record
  })

  it('ignores any price the browser tries to send', async () => {
    const s = await shop()
    const res = await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 1, unitPrice: '1' }])
    expect(res.status).toBe(400)
  })

  it('rejects bad quantities and an empty sale', async () => {
    const s = await shop()
    for (const quantity of [0, -1, 1.5, 10001]) {
      expect((await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity }])).status).toBe(400)
    }
    expect((await sell(s.agent, s.business, [])).status).toBe(400)
    expect((await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 1 }], { paymentMethod: 'cheque' })).status).toBe(400)
    expect(await count('sales')).toBe(0)
  })

  it('refuses to sell more than is in stock, and inactive items', async () => {
    const s = await shop()
    const over = await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 11 }])
    expect(over.status).toBe(409)
    // Two lines for the same item are added together before the check.
    const split = await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 6 }, { itemId: s.sugar.id, quantity: 6 }])
    expect(split.status).toBe(409)
    expect(await stock(s.agent, s.business, s.sugar)).toBe(10)

    await s.agent.patch(`${itemUrl(s.business)}/${s.repair.id}/status`).send({ status: 'inactive' })
    expect((await sell(s.agent, s.business, [{ itemId: s.repair.id, quantity: 1 }])).status).toBe(400)
    expect(await count('sales')).toBe(0)
  })

  it('saves nothing if a step fails after stock was deducted', async () => {
    const s = await shop()
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await pool.query(`CREATE TRIGGER test_fail_movement BEFORE INSERT ON inventory_movements
      FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'forced failure'`)
    try {
      const res = await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 2 }])
      expect(res.status).toBe(500)
    } finally {
      await pool.query('DROP TRIGGER IF EXISTS test_fail_movement')
      quiet.mockRestore()
    }
    expect(await count('sales')).toBe(0)
    expect(await count('sale_items')).toBe(0)
    expect(await stock(s.agent, s.business, s.sugar)).toBe(10)
    expect(await count('inventory_movements')).toBe(1) // only the opening balance
  })

  it('records a repeated or simultaneous submit only once', async () => {
    const s = await shop()
    const body = { idempotencyKey: randomUUID(), paymentMethod: 'cash', items: [{ itemId: s.sugar.id, quantity: 2 }] }
    const [first, second] = await Promise.all([s.agent.post(url(s.business)).send(body), s.agent.post(url(s.business)).send(body)])
    expect([first.status, second.status].sort()).toEqual([200, 201])
    expect(first.body.data.id).toBe(second.body.data.id)
    expect((await s.agent.post(url(s.business)).send(body)).status).toBe(200)
    expect(await count('sales')).toBe(1)
    expect(await stock(s.agent, s.business, s.sugar)).toBe(8)
  })

  it('keeps the price and cost as they were when the sale was made', async () => {
    const s = await shop()
    const sale = (await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 1 }])).body.data
    await s.agent.put(`${itemUrl(s.business)}/${s.sugar.id}`).send({ name: 'Sugar 1kg', sellingPrice: '999', purchaseCost: '500' })
    const again = (await s.agent.get(`${url(s.business)}/${sale.id}`)).body.data
    expect(again.total).toBe('210.50')
    expect(again.items[0]).toMatchObject({ unitPrice: '210.50', unitCost: '180.00', name: 'Sugar 1kg' })
  })

  it('limits discounts', async () => {
    const s = await shop()
    const line = [{ itemId: s.sugar.id, quantity: 1 }]
    expect((await sell(s.agent, s.business, line, { discount: '300' })).status).toBe(400)
    expect((await sell(s.agent, s.business, line, { discount: '-5' })).status).toBe(400)
    const cashier = await staffMember(s, 'cashier')
    expect((await sell(cashier, s.business, line, { discount: '10' })).status).toBe(403)
    expect((await sell(cashier, s.business, line)).status).toBe(201)
  })

  it('keeps one business away from another', async () => {
    const a = await shop('a@example.com')
    const b = await ownerWithBusiness('b@example.com', { category: 'electronics', name: 'Other Shop' })
    const sale = (await sell(a.agent, a.business, [{ itemId: a.sugar.id, quantity: 1 }])).body.data

    expect((await b.agent.get(`${url(a.business)}/${sale.id}`)).status).toBe(404)
    expect((await b.agent.get(`${url(b.business)}/${sale.id}`)).status).toBe(404)
    expect((await b.agent.get(url(b.business))).body.data.total).toBe(0)
    expect((await sell(b.agent, a.business, [{ itemId: a.sugar.id, quantity: 1 }])).status).toBe(404)
    // A's item id inside B's business: refused, and A's stock is untouched.
    expect((await sell(b.agent, b.business, [{ itemId: a.sugar.id, quantity: 1 }])).status).toBe(400)
    expect(await stock(a.agent, a.business, a.sugar)).toBe(9)
  })

  it('shows cashiers only their own sales and hides costs', async () => {
    const s = await shop()
    const cashier = await staffMember(s, 'cashier')
    const line = [{ itemId: s.sugar.id, quantity: 1 }]
    const mine = (await sell(cashier, s.business, line)).body.data
    const owners = (await sell(s.agent, s.business, line)).body.data

    expect((await cashier.get(url(s.business))).body.data.items.map((x) => x.id)).toEqual([mine.id])
    expect((await cashier.get(`${url(s.business)}/${owners.id}`)).status).toBe(404)
    expect('unitCost' in (await cashier.get(`${url(s.business)}/${mine.id}`)).body.data.items[0]).toBe(false)
    expect((await s.agent.get(url(s.business))).body.data.total).toBe(2)
    expect((await cashier.get(`${url(s.business)}/summary`)).status).toBe(403)

    const stocker = await staffMember(s, 'inventory_manager')
    expect((await stocker.get(url(s.business))).status).toBe(403)
  })

  
it('totals only completed sales for the summary and filters by date', async () => {
  const s = await shop()
  await sell(s.agent, s.business, [{ itemId: s.sugar.id, quantity: 2 }])

  const summary = (await s.agent.get(`${url(s.business)}/summary`)).body.data

  expect(summary.today).toEqual({ total: '421.00', count: 1 })
  expect(summary.month.total).toBe('421.00')

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  expect(
    (await s.agent.get(`${url(s.business)}?from=${today}&to=${today}`)).body.data.total
  ).toBe(1)

  expect(
    (await s.agent.get(`${url(s.business)}?from=2000-01-01&to=2000-01-02`)).body.data.total
  ).toBe(0)

  expect(
    (await s.agent.get(`${url(s.business)}?paymentMethod=card`)).body.data.total
  ).toBe(0)
})

  it('does not touch stock for a business that does not track it', async () => {
    const owner = await ownerWithBusiness('a@example.com', { category: 'restaurant' })
    const meal = (await owner.agent.post(itemUrl(owner.business)).send({ type: 'product', name: 'Chips', sellingPrice: '250' })).body.data
    const res = await sell(owner.agent, owner.business, [{ itemId: meal.id, quantity: 4 }])
    expect(res.status).toBe(201)
    expect(res.body.data.total).toBe('1000.00')
    expect(await count('inventory_movements')).toBe(0)
  })
})

describe('expenses', () => {
  const url = (b) => `/api/businesses/${b.id}/expenses`
  const rent = { description: 'Shop rent', category: 'rent', amount: '15000', expenseDate: '2026-12-01', paymentMethod: 'mpesa' }
  const manager = async (owner) => {
    const staff = await signUp('manager@example.com')
    await pool.execute("INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, 'manager')", [owner.business.id, staff.userId])
    return staff.agent
  }

  it('records an expense with an exact amount', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const res = await agent.post(url(business)).send(rent)
    expect(res.status).toBe(201)
    expect(res.body.data).toMatchObject({ amount: '15000.00', expenseDate: '2026-12-01', category: 'rent', status: 'recorded' })
  })

  it('rejects bad amounts, categories and dates', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    for (const change of [{ amount: '0' }, { amount: '-5' }, { amount: '10.999' }, { amount: 'abc' }, { category: 'stock_purchase' }, { expenseDate: '2026-13-45' }, { expenseDate: '2999-01-01' }, { description: '' }]) {
      expect((await agent.post(url(business)).send({ ...rent, ...change })).status).toBe(400)
    }
    expect(await count('expenses')).toBe(0)
  })

  it('is for owners and managers only', async () => {
    const owner = await ownerWithBusiness('a@example.com')
    const staff = await signUp('cashier@example.com')
    await pool.execute("INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, 'cashier')", [owner.business.id, staff.userId])
    expect((await staff.agent.get(url(owner.business))).status).toBe(403)
    expect((await staff.agent.post(url(owner.business)).send(rent)).status).toBe(403)
    expect((await (await manager(owner)).post(url(owner.business)).send(rent)).status).toBe(201)
  })

  it('keeps one business away from another', async () => {
    const a = await ownerWithBusiness('a@example.com')
    const b = await ownerWithBusiness('b@example.com', { name: 'Other Shop' })
    const id = (await a.agent.post(url(a.business)).send(rent)).body.data.id
    expect((await b.agent.get(`${url(a.business)}/${id}`)).status).toBe(404)
    expect((await b.agent.get(`${url(b.business)}/${id}`)).status).toBe(404)
    expect((await b.agent.put(`${url(b.business)}/${id}`).send(rent)).status).toBe(404)
    expect((await b.agent.post(`${url(b.business)}/${id}/reverse`).send({ reason: 'not yours' })).status).toBe(404)
    expect((await b.agent.get(url(b.business))).body.data.total).toBe(0)
    expect((await a.agent.get(`${url(a.business)}/${id}`)).body.data.status).toBe('recorded')
  })

  it('edits, reverses with a reason, and leaves reversed ones out of totals', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const first = (await agent.post(url(business)).send(rent)).body.data
    const second = (await agent.post(url(business)).send({ ...rent, description: 'Power', category: 'utilities', amount: '2500.50' })).body.data

    const edited = await agent.put(`${url(business)}/${second.id}`).send({ ...rent, description: 'Power bill', category: 'utilities', amount: '3000' })
    expect(edited.body.data).toMatchObject({ description: 'Power bill', amount: '3000.00', paymentMethod: 'mpesa' })

    expect((await agent.post(`${url(business)}/${first.id}/reverse`).send({})).status).toBe(400)
    const reversed = await agent.post(`${url(business)}/${first.id}/reverse`).send({ reason: 'Entered twice' })
    expect(reversed.body.data).toMatchObject({ status: 'reversed', reversalReason: 'Entered twice' })
    expect((await agent.post(`${url(business)}/${first.id}/reverse`).send({ reason: 'again' })).status).toBe(409)
    expect((await agent.put(`${url(business)}/${first.id}`).send(rent)).status).toBe(409)

   
    expect((await agent.delete(`${url(business)}/${first.id}`)).status).toBe(404)
    expect(await count('expenses')).toBe(2)
  })

  it('filters by date, category and status', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    await agent.post(url(business)).send(rent)
    await agent.post(url(business)).send({ ...rent, description: 'Fuel', category: 'transport', amount: '800', expenseDate: '2026-12-05' })
    const total = async (q) => (await agent.get(`${url(business)}?${q}`)).body.data.total
    expect(await total('from=2026-12-03&to=2026-12-31')).toBe(1)
    expect(await total('category=rent')).toBe(1)
    expect(await total('status=reversed')).toBe(0)
    expect((await agent.get(`${url(business)}?from=2026-12-01&to=2026-12-31`)).body.data.recordedTotal).toBe('15800.00')
  })

  it('counts this month in the summary', async () => {
    const { agent, business } = await ownerWithBusiness('a@example.com')
    const today = new Date().toISOString().slice(0, 10)
    await agent.post(url(business)).send({ ...rent, expenseDate: today, amount: '120.25' })
    expect((await agent.get(`${url(business)}/summary`)).body.data.month).toEqual({ total: '120.25', count: 1 })
  })
})
