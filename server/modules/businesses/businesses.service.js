import { pool, withTransaction } from '../../config/db.js'
import { audit } from '../../utils/audit.js'
import { HttpError } from '../../utils/http.js'
import { findCategory } from '../categories/categories.service.js'

const COLUMNS = `b.id, b.business_name AS name, b.business_category AS category, b.description,
  b.phone, b.email, b.location, b.county, b.currency, b.status, b.created_at AS createdAt`

/**
 * Creates the business, owner membership, settings and modules together.
 * `actorId` is who performed the action (an administrator, or the owner).
 */
export async function createBusiness(userId, input, actorId = userId) {
  return withTransaction(async (db) => {
    const preset = await findCategory(input.category, db)
    if (!preset?.active) throw new HttpError(400, 'Choose a business category from the list.')

    const [result] = await db.execute(
      `INSERT INTO businesses
         (business_name, business_category, description, phone, email, location, county, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name,
        input.category,
        input.description ?? null,
        input.phone,
        input.email ?? null,
        input.location,
        input.county ?? null,
        input.currency,
      ],
    )
    const businessId = result.insertId
    await db.execute(
      "INSERT INTO business_memberships (business_id, user_id, role) VALUES (?, ?, 'owner')",
      [businessId, userId],
    )
    await db.execute(
      'INSERT INTO business_settings (business_id, sells, inventory_enabled) VALUES (?, ?, ?)',
      [businessId, preset.sells, preset.inventoryEnabled],
    )
    for (const moduleKey of preset.modules) {
      await db.execute('INSERT INTO business_modules (business_id, module_key) VALUES (?, ?)', [
        businessId,
        moduleKey,
      ])
    }
    await audit(db, { actorId, businessId, action: 'business.registered', details: input.name })
    return businessId
  })
}

export async function listBusinessesForUser(userId) {
  const [rows] = await pool.execute(
    `SELECT ${COLUMNS}, m.role
       FROM business_memberships m
       JOIN businesses b ON b.id = m.business_id
      WHERE m.user_id = ? AND m.status = 'active'
      ORDER BY b.business_name`,
    [userId],
  )
  return rows
}

// Callers must have passed requireMembership for this businessId.
export async function getBusiness(businessId) {
  const [rows] = await pool.execute(
    `SELECT ${COLUMNS}, c.label AS categoryLabel, c.item_label AS itemLabel,
            s.sells, s.inventory_enabled AS inventoryEnabled
       FROM businesses b
       JOIN business_categories c ON c.category_key = b.business_category
       JOIN business_settings s ON s.business_id = b.id
      WHERE b.id = ?`,
    [businessId],
  )
  if (!rows[0]) throw new HttpError(404, 'Business not found.')
  const [modules] = await pool.execute(
    'SELECT module_key FROM business_modules WHERE business_id = ? AND enabled = TRUE',
    [businessId],
  )
  return {
    ...rows[0],
    inventoryEnabled: Boolean(rows[0].inventoryEnabled),
    modules: modules.map((m) => m.module_key),
  }
}

export async function updateBusiness(businessId, input) {
  await pool.execute(
    `UPDATE businesses
        SET business_name = ?, description = ?, phone = ?, email = ?, location = ?, county = ?
      WHERE id = ?`,
    [
      input.name,
      input.description ?? null,
      input.phone,
      input.email ?? null,
      input.location,
      input.county ?? null,
      businessId,
    ],
  )
}

export async function getSettings(businessId) {
  const [rows] = await pool.execute(
    'SELECT sells, inventory_enabled, timezone FROM business_settings WHERE business_id = ?',
    [businessId],
  )
  if (!rows[0]) throw new HttpError(404, 'Settings not found.')
  return {
    sells: rows[0].sells,
    inventoryEnabled: Boolean(rows[0].inventory_enabled),
    timezone: rows[0].timezone,
  }
}

export async function updateSettings(businessId, { inventoryEnabled, timezone }) {
  const current = await getSettings(businessId)
  if (inventoryEnabled && current.sells === 'services') {
    throw new HttpError(400, 'A service-only business does not use inventory.')
  }
  await withTransaction(async (db) => {
    await db.execute(
      'UPDATE business_settings SET inventory_enabled = ?, timezone = ? WHERE business_id = ?',
      [inventoryEnabled, timezone, businessId],
    )
    await db.execute(
      `INSERT INTO business_modules (business_id, module_key, enabled) VALUES (?, 'inventory', ?)
       ON DUPLICATE KEY UPDATE enabled = ?`,
      [businessId, inventoryEnabled, inventoryEnabled],
    )
  })
}

export async function countMembers(businessId) {
  const [rows] = await pool.execute(
    "SELECT COUNT(*) AS total FROM business_memberships WHERE business_id = ? AND status = 'active'",
    [businessId],
  )
  return rows[0].total
}
