import { pool, withTransaction } from '../../config/db.js'
import { ITEM_MANAGERS } from '../../config/roles.js'
import { HttpError } from '../../utils/http.js'
import { getSettings } from '../businesses/businesses.service.js'

const PAGE_SIZE = 20
const INVALID = 'Please check the information you entered.'

const FROM = `FROM items i
  JOIN business_settings s ON s.business_id = i.business_id
  LEFT JOIN item_categories c ON c.business_id = i.business_id AND c.id = i.category_id`
const COLUMNS = `i.id, i.item_type AS type, i.name, i.description, i.sku, i.category_id AS categoryId,
  c.name AS categoryName, i.selling_price AS sellingPrice, i.purchase_cost AS purchaseCost,
  i.quantity, i.reorder_level AS reorderLevel, i.duration_minutes AS durationMinutes, i.status,
  i.created_at AS createdAt, i.updated_at AS updatedAt,
  (i.item_type = 'product' AND s.inventory_enabled) AS tracksStock`
const LOW_STOCK = `(i.item_type = 'product' AND s.inventory_enabled AND i.status = 'active'
  AND i.quantity <= i.reorder_level)`

function shape(row, role) {
  const tracksStock = Boolean(row.tracksStock)
  const item = {
    ...row,
    tracksStock,
    quantity: tracksStock ? row.quantity : null,
    reorderLevel: tracksStock ? row.reorderLevel : null,
    lowStock: tracksStock && row.status === 'active' && row.quantity <= row.reorderLevel,
  }
  // Cashiers and similar roles can sell an item but not see what it cost.
  if (!ITEM_MANAGERS.includes(role)) delete item.purchaseCost
  return item
}

function invalid(field, message) {
  return { field, message }
}

function checkAgainstSettings(input, type, settings) {
  const problems = []
  if (type === 'service') {
    if (input.quantity !== undefined) problems.push(invalid('quantity', 'Stock does not apply to services'))
    if (input.reorderLevel !== undefined) problems.push(invalid('reorderLevel', 'Stock does not apply to services'))
  } else {
    if (input.durationMinutes !== undefined) problems.push(invalid('durationMinutes', 'Duration applies to services only'))
    if (!settings.inventoryEnabled) {
      if (input.quantity !== undefined) problems.push(invalid('quantity', 'Stock tracking is off for this business'))
      if (input.reorderLevel !== undefined) problems.push(invalid('reorderLevel', 'Stock tracking is off for this business'))
    }
  }
  if (problems.length) throw new HttpError(400, INVALID, problems)
}

async function checkCategory(businessId, categoryId) {
  if (categoryId === undefined) return
  const [rows] = await pool.execute('SELECT id FROM item_categories WHERE id = ? AND business_id = ?', [
    categoryId,
    businessId,
  ])
  if (!rows[0]) throw new HttpError(400, INVALID, [invalid('categoryId', 'Choose a category from the list')])
}

function duplicateSku(error) {
  if (error.code === 'ER_DUP_ENTRY') {
    return new HttpError(409, 'Another item already uses that SKU.', [invalid('sku', 'Already used')])
  }
  return error
}

export async function listItems(businessId, role, query) {
  const where = ['i.business_id = ?']
  const values = [businessId]
  if (query.search) {
    const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
    where.push('(i.name LIKE ? OR i.sku LIKE ?)')
    values.push(like, like)
  }
  for (const [key, column] of [['type', 'i.item_type'], ['status', 'i.status'], ['categoryId', 'i.category_id']]) {
    if (query[key]) {
      where.push(`${column} = ?`)
      values.push(query[key])
    }
  }
  if (query.lowStock) where.push(LOW_STOCK)
  const clause = where.join(' AND ')

  const [[count]] = await pool.query(`SELECT COUNT(*) AS total ${FROM} WHERE ${clause}`, values)
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} ${FROM} WHERE ${clause} ORDER BY i.name, i.id LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  )
  return { items: rows.map((r) => shape(r, role)), total: count.total, page: query.page, pageSize: PAGE_SIZE }
}

export async function getItem(businessId, role, id) {
  const [rows] = await pool.execute(`SELECT ${COLUMNS} ${FROM} WHERE i.business_id = ? AND i.id = ?`, [
    businessId,
    id,
  ])
  if (!rows[0]) throw new HttpError(404, 'Item not found.')
  return shape(rows[0], role)
}

export async function createItem(businessId, role, input, userId) {
  const settings = await getSettings(businessId)
  if (settings.sells === 'services' && input.type === 'product') {
    throw new HttpError(400, INVALID, [invalid('type', 'This business sells services only')])
  }
  if (settings.sells === 'products' && input.type === 'service') {
    throw new HttpError(400, INVALID, [invalid('type', 'This business sells products only')])
  }
  checkAgainstSettings(input, input.type, settings)
  await checkCategory(businessId, input.categoryId)

  const tracked = input.type === 'product' && settings.inventoryEnabled
  try {
    const id = await withTransaction(async (db) => {
      const [result] = await db.execute(
        `INSERT INTO items (business_id, category_id, item_type, name, description, sku, selling_price,
                            purchase_cost, quantity, reorder_level, duration_minutes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          businessId,
          input.categoryId ?? null,
          input.type,
          input.name,
          input.description ?? null,
          input.sku ?? null,
          input.sellingPrice,
          input.purchaseCost ?? null,
          tracked ? (input.quantity ?? 0) : 0,
          tracked ? (input.reorderLevel ?? 0) : 0,
          input.durationMinutes ?? null,
        ],
      )
      if (tracked) {
        const opening = input.quantity ?? 0
        await db.execute(
          `INSERT INTO inventory_movements (business_id, item_id, movement_type, quantity_change,
                                            quantity_after, reason, created_by)
           VALUES (?, ?, 'opening', ?, ?, 'Opening balance', ?)`,
          [businessId, result.insertId, opening, opening, userId],
        )
      }
      return result.insertId
    })
    return getItem(businessId, role, id)
  } catch (error) {
    throw duplicateSku(error)
  }
}

// Replaces the editable fields: optional fields that are left out are cleared.
export async function updateItem(businessId, role, id, input) {
  const [rows] = await pool.execute(
    'SELECT item_type, reorder_level FROM items WHERE id = ? AND business_id = ?',
    [id, businessId],
  )
  if (!rows[0]) throw new HttpError(404, 'Item not found.')
  const settings = await getSettings(businessId)
  checkAgainstSettings(input, rows[0].item_type, settings)
  await checkCategory(businessId, input.categoryId)

  const tracked = rows[0].item_type === 'product' && settings.inventoryEnabled
  try {
    await pool.execute(
      `UPDATE items
          SET category_id = ?, name = ?, description = ?, sku = ?, selling_price = ?,
              purchase_cost = ?, reorder_level = ?, duration_minutes = ?
        WHERE id = ? AND business_id = ?`,
      [
        input.categoryId ?? null,
        input.name,
        input.description ?? null,
        input.sku ?? null,
        input.sellingPrice,
        input.purchaseCost ?? null,
        tracked ? (input.reorderLevel ?? 0) : rows[0].reorder_level,
        input.durationMinutes ?? null,
        id,
        businessId,
      ],
    )
  } catch (error) {
    throw duplicateSku(error)
  }
  return getItem(businessId, role, id)
}

// Items are deactivated, never deleted, so past records that mention them stay intact.
export async function setItemStatus(businessId, role, id, status) {
  const [result] = await pool.execute('UPDATE items SET status = ? WHERE id = ? AND business_id = ?', [
    status,
    id,
    businessId,
  ])
  if (!result.affectedRows) throw new HttpError(404, 'Item not found.')
  return getItem(businessId, role, id)
}

export async function getSummary(businessId) {
  const [[row]] = await pool.execute(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(i.status = 'active'), 0) AS active,
            COALESCE(SUM(i.item_type = 'product'), 0) AS products,
            COALESCE(SUM(i.item_type = 'service'), 0) AS services,
            COALESCE(SUM(${LOW_STOCK}), 0) AS lowStock
       ${FROM} WHERE i.business_id = ?`,
    [businessId],
  )
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]))
}

export async function listCategories(businessId) {
  const [rows] = await pool.execute('SELECT id, name FROM item_categories WHERE business_id = ? ORDER BY name', [
    businessId,
  ])
  return rows
}

export async function createCategory(businessId, { name }) {
  try {
    const [result] = await pool.execute('INSERT INTO item_categories (business_id, name) VALUES (?, ?)', [
      businessId,
      name,
    ])
    return { id: result.insertId, name }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You already have a category with that name.')
    throw error
  }
}
