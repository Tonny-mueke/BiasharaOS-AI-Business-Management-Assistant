import { modulesFor } from '../../config/categories.js'
import { pool } from '../../config/db.js'

const COLUMNS = `category_key AS \`key\`, label, sells, inventory_enabled AS inventoryEnabled,
  item_label AS itemLabel, active`

function shape(row) {
  const inventoryEnabled = Boolean(row.inventoryEnabled)
  return {
    ...row,
    inventoryEnabled,
    active: Boolean(row.active),
    modules: modulesFor(inventoryEnabled),
  }
}

export async function listCategories({ activeOnly = true } = {}) {
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} FROM business_categories ${activeOnly ? 'WHERE active = TRUE' : ''}
      ORDER BY label`,
  )
  return rows.map(shape)
}

export async function findCategory(key, db = pool) {
  const [rows] = await db.execute(
    `SELECT ${COLUMNS} FROM business_categories WHERE category_key = ?`,
    [key],
  )
  return rows[0] ? shape(rows[0]) : null
}
