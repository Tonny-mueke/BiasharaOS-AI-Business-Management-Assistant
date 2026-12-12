import { pool, withTransaction } from '../../config/db.js'
import { HttpError } from '../../utils/http.js'
import { getSettings } from '../businesses/businesses.service.js'

const PAGE_SIZE = 25
export const MAX_STOCK = 1_000_000

async function requireTracking(businessId) {
  const settings = await getSettings(businessId)
  if (!settings.inventoryEnabled) throw new HttpError(409, 'Stock tracking is off for this business.')
}

/** Adds or removes stock. The item row is locked, so two people cannot overwrite each other. */
export async function adjustStock(businessId, userId, input) {
  await requireTracking(businessId)
  return withTransaction(async (db) => {
    const [rows] = await db.execute(
      'SELECT id, name, item_type, quantity FROM items WHERE id = ? AND business_id = ? FOR UPDATE',
      [input.itemId, businessId],
    )
    const item = rows[0]
    if (!item) throw new HttpError(404, 'Item not found.')
    if (item.item_type !== 'product') throw new HttpError(400, 'Stock applies to products only.')

    const after = item.quantity + (input.direction === 'in' ? input.quantity : -input.quantity)
    if (after < 0) {
      throw new HttpError(409, `You cannot remove ${input.quantity}: only ${item.quantity} of ${item.name} in stock.`)
    }
    if (after > MAX_STOCK) throw new HttpError(400, 'That would make the stock too large.')

    await db.execute('UPDATE items SET quantity = ? WHERE id = ? AND business_id = ?', [after, item.id, businessId])
    const [result] = await db.execute(
      `INSERT INTO inventory_movements (business_id, item_id, movement_type, quantity_change,
                                        quantity_after, reason, reference_type, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 'adjustment', ?)`,
      [
        businessId,
        item.id,
        input.direction === 'in' ? 'adjustment_in' : 'adjustment_out',
        input.direction === 'in' ? input.quantity : -input.quantity,
        after,
        input.reason,
        userId,
      ],
    )
    return { movementId: result.insertId, itemId: item.id, name: item.name, quantityBefore: item.quantity, quantityAfter: after }
  })
}

export async function listMovements(businessId, query) {
  await requireTracking(businessId)
  const where = ['m.business_id = ?']
  const values = [businessId]
  if (query.itemId) (where.push('m.item_id = ?'), values.push(query.itemId))
  if (query.type) (where.push('m.movement_type = ?'), values.push(query.type))
  const clause = where.join(' AND ')
  const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM inventory_movements m WHERE ${clause}`, values)
  const [rows] = await pool.query(
    `SELECT m.id, m.item_id AS itemId, i.name AS itemName, m.movement_type AS type,
            m.quantity_change AS quantityChange, m.quantity_after AS quantityAfter, m.reason,
            m.reference_type AS referenceType, m.reference_id AS referenceId,
            m.created_at AS createdAt, u.full_name AS createdBy
       FROM inventory_movements m
       JOIN items i ON i.business_id = m.business_id AND i.id = m.item_id
       JOIN users u ON u.id = m.created_by
      WHERE ${clause} ORDER BY m.id DESC LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, page: query.page, pageSize: PAGE_SIZE }
}

// Stock value is quantity x cost. A product with no cost recorded counts as 0 and is flagged.
export async function getStockSummary(businessId) {
  await requireTracking(businessId)
  const [[row]] = await pool.execute(
    `SELECT COUNT(*) AS trackedProducts,
            COALESCE(SUM(quantity <= reorder_level), 0) AS lowStock,
            COALESCE(SUM(quantity = 0), 0) AS outOfStock,
            COALESCE(SUM(quantity * COALESCE(purchase_cost, 0)), 0) AS valueAtCost,
            COALESCE(SUM(quantity * selling_price), 0) AS valueAtSellingPrice,
            COALESCE(SUM(purchase_cost IS NULL), 0) AS withoutCost
       FROM items WHERE business_id = ? AND item_type = 'product' AND status = 'active'`,
    [businessId],
  )
  return {
    trackedProducts: Number(row.trackedProducts),
    lowStock: Number(row.lowStock),
    outOfStock: Number(row.outOfStock),
    valueAtCost: String(row.valueAtCost),
    valueAtSellingPrice: String(row.valueAtSellingPrice),
    withoutCost: Number(row.withoutCost),
  }
}
