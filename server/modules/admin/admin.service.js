// Platform-level information only. Nothing here reads a business's sales,
// expenses or customers.
import { pool, withTransaction } from '../../config/db.js'
import { audit } from '../../utils/audit.js'
import { HttpError } from '../../utils/http.js'
import { createBusiness } from '../businesses/businesses.service.js'

const PAGE_SIZE = 20

export async function getDashboard() {
  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS total,
            SUM(status = 'active') AS active,
            SUM(status = 'suspended') AS suspended,
            SUM(status = 'inactive') AS inactive,
            SUM(created_at >= NOW() - INTERVAL 30 DAY) AS newLast30Days
       FROM businesses`,
  )
  const [[users]] = await pool.query('SELECT COUNT(*) AS total FROM users')
  const [months] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS registrations
       FROM businesses
      WHERE created_at >= DATE_FORMAT(NOW() - INTERVAL 5 MONTH, '%Y-%m-01')
      GROUP BY month
      ORDER BY month`,
  )
  return {
    businesses: Object.fromEntries(
      Object.entries(totals).map(([key, value]) => [key, Number(value ?? 0)]),
    ),
    users: users.total,
    registrationsByMonth: months,
  }
}

export async function listBusinesses({ search, status, category, page }) {
  const where = []
  const values = []
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`
    where.push('(b.business_name LIKE ? OR b.location LIKE ? OR b.county LIKE ?)')
    values.push(like, like, like)
  }
  if (status) {
    where.push('b.status = ?')
    values.push(status)
  }
  if (category) {
    where.push('b.business_category = ?')
    values.push(category)
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''

  const [[count]] = await pool.query(
    `SELECT COUNT(*) AS total FROM businesses b ${clause}`,
    values,
  )
  const [rows] = await pool.query(
    `SELECT b.id, b.business_name AS name, c.label AS categoryLabel, b.location, b.county,
            b.status, b.created_at AS createdAt
       FROM businesses b
       JOIN business_categories c ON c.category_key = b.business_category
       ${clause}
      ORDER BY b.created_at DESC, b.id DESC
      LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, page, pageSize: PAGE_SIZE }
}

export async function getBusinessDetails(id) {
  const [rows] = await pool.execute(
    `SELECT b.id, b.business_name AS name, c.label AS categoryLabel, b.description, b.phone,
            b.email, b.location, b.county, b.currency, b.status, b.created_at AS createdAt
       FROM businesses b
       JOIN business_categories c ON c.category_key = b.business_category
      WHERE b.id = ?`,
    [id],
  )
  if (!rows[0]) throw new HttpError(404, 'Business not found.')
  const [members] = await pool.execute(
    `SELECT u.full_name AS fullName, u.email, u.phone, m.role
       FROM business_memberships m
       JOIN users u ON u.id = m.user_id
      WHERE m.business_id = ? AND m.status = 'active'
      ORDER BY m.id`,
    [id],
  )
  const [history] = await pool.execute(
    `SELECT a.id, a.action, a.details, a.created_at AS createdAt, u.full_name AS actor
       FROM audit_logs a
       JOIN users u ON u.id = a.actor_user_id
      WHERE a.business_id = ?
      ORDER BY a.id DESC
      LIMIT 20`,
    [id],
  )
  return {
    ...rows[0],
    owners: members.filter((m) => m.role === 'owner'),
    memberCount: members.length,
    history,
  }
}

export async function setStatus(actorId, businessId, { status, reason }) {
  await withTransaction(async (db) => {
    const [rows] = await db.execute('SELECT status FROM businesses WHERE id = ? FOR UPDATE', [
      businessId,
    ])
    if (!rows[0]) throw new HttpError(404, 'Business not found.')
    if (rows[0].status === status) throw new HttpError(409, `The business is already ${status}.`)
    await db.execute('UPDATE businesses SET status = ? WHERE id = ?', [status, businessId])
    await audit(db, {
      actorId,
      businessId,
      action: 'business.status_changed',
      details: `${rows[0].status} to ${status}${reason ? `: ${reason}` : ''}`,
    })
  })
}

export async function createForOwner(actorId, { ownerEmail, ...input }) {
  const [rows] = await pool.execute(
    "SELECT id FROM users WHERE email = ? AND account_status = 'active'",
    [ownerEmail],
  )
  if (!rows[0]) {
    throw new HttpError(400, 'No account uses that email. Ask the owner to register first.')
  }
  return createBusiness(rows[0].id, input, actorId)
}

export async function createCategory(actorId, input) {
  try {
    await withTransaction(async (db) => {
      await db.execute(
        `INSERT INTO business_categories
           (category_key, label, sells, inventory_enabled, item_label, active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.key, input.label, input.sells, input.inventoryEnabled, input.itemLabel, input.active],
      )
      await audit(db, { actorId, action: 'category.created', details: input.key })
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'That category key is taken.')
    throw error
  }
}

// Affects businesses registered from now on; the item label updates everywhere.
export async function updateCategory(actorId, key, input) {
  await withTransaction(async (db) => {
    const [result] = await db.execute(
      `UPDATE business_categories
          SET label = ?, sells = ?, inventory_enabled = ?, item_label = ?, active = ?
        WHERE category_key = ?`,
      [input.label, input.sells, input.inventoryEnabled, input.itemLabel, input.active, key],
    )
    if (!result.affectedRows) throw new HttpError(404, 'Category not found.')
    await audit(db, { actorId, action: 'category.updated', details: key })
  })
}

export async function listActivity({ page }) {
  const [[count]] = await pool.query('SELECT COUNT(*) AS total FROM audit_logs')
  const [rows] = await pool.query(
    `SELECT a.id, a.action, a.details, a.created_at AS createdAt, u.full_name AS actor,
            b.business_name AS business
       FROM audit_logs a
       JOIN users u ON u.id = a.actor_user_id
       LEFT JOIN businesses b ON b.id = a.business_id
      ORDER BY a.id DESC
      LIMIT ? OFFSET ?`,
    [PAGE_SIZE, (page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, page, pageSize: PAGE_SIZE }
}
