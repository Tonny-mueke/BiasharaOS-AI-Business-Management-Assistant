import crypto from 'node:crypto'
import { pool, withTransaction } from '../../config/db.js'
import { SALES_VIEW_ALL } from '../../config/roles.js'
import { HttpError } from '../../utils/http.js'
import { MAX_CENTS, fromCents, toCents } from '../../utils/money.js'
import { monthStart, nextDate, startOfDay, todayIn, weekStart } from '../../utils/time.js'
import { getSettings } from '../businesses/businesses.service.js'

const PAGE_SIZE = 20
const bad = (field, message) =>
  new HttpError(400, 'Please check the information you entered.', [{ field, message }])

const COLUMNS = `s.id, s.reference, s.sale_date AS saleDate, s.subtotal, s.discount_amount AS discount,
  s.total, s.payment_method AS paymentMethod, s.payment_reference AS paymentReference,
  s.payment_status AS paymentStatus, s.status, u.full_name AS recordedBy,
  s.customer_id AS customerId, c.name AS customerName`
const FROM = `FROM sales s JOIN users u ON u.id = s.recorded_by
  LEFT JOIN customers c ON c.business_id = s.business_id AND c.id = s.customer_id`

// Owners and managers see every sale; everyone else sees only the sales they recorded.
function scope(user, role) {
  return SALES_VIEW_ALL.includes(role) ? { sql: '', values: [] } : { sql: ' AND s.recorded_by = ?', values: [user.id] }
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function newReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  const tail = Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')
  return `SL-${date}-${tail}`
}

async function findByKey(businessId, key) {
  const [rows] = await pool.execute('SELECT id, recorded_by FROM sales WHERE business_id = ? AND idempotency_key = ?', [
    businessId,
    key,
  ])
  return rows[0]
}

export async function getSale(businessId, user, role, id) {
  const where = scope(user, role)
  const [rows] = await pool.execute(`SELECT ${COLUMNS} ${FROM} WHERE s.business_id = ? AND s.id = ?${where.sql}`, [
    businessId,
    id,
    ...where.values,
  ])
  if (!rows[0]) throw new HttpError(404, 'Sale not found.')
  const [items] = await pool.execute(
    `SELECT id, item_id AS itemId, item_name AS name, item_type AS type, quantity,
            unit_price AS unitPrice, unit_cost AS unitCost, line_total AS lineTotal
       FROM sale_items WHERE business_id = ? AND sale_id = ? ORDER BY id`,
    [businessId, id],
  )
  // What an item cost you is for owners and managers only.
  if (!SALES_VIEW_ALL.includes(role)) for (const item of items) delete item.unitCost
  return { ...rows[0], items }
}

async function record(db, businessId, user, wanted, input) {
  const [rows] = await db.query(
    `SELECT id, item_type, name, selling_price, purchase_cost, quantity, status
       FROM items WHERE business_id = ? AND id IN (?) ORDER BY id FOR UPDATE`,
    [businessId, [...wanted.keys()]],
  )
  const [[settings]] = await db.execute('SELECT inventory_enabled FROM business_settings WHERE business_id = ?', [businessId])
  const found = new Map(rows.map((r) => [r.id, r]))

  if (input.customerId) {
    const [customers] = await db.execute('SELECT status FROM customers WHERE id = ? AND business_id = ?', [
      input.customerId,
      businessId,
    ])
    if (!customers[0]) throw bad('customerId', 'Choose a customer from your list.')
    if (customers[0].status !== 'active') throw bad('customerId', 'That customer is inactive.')
  }

  let subtotal = 0n
  const lines = []
  for (const [id, quantity] of wanted) {
    const item = found.get(id)
    if (!item) throw bad('items', 'One of the items was not found.')
    if (item.status !== 'active') throw bad('items', `${item.name} is inactive and cannot be sold.`)
    const tracked = item.item_type === 'product' && Boolean(settings.inventory_enabled)
    if (tracked && item.quantity < quantity) {
      throw new HttpError(409, `Not enough stock for ${item.name}. Available: ${item.quantity}.`)
    }
    const unit = toCents(item.selling_price)
    const lineTotal = unit * BigInt(quantity)
    subtotal += lineTotal
    lines.push({ item, quantity, tracked, unit, lineTotal })
  }
  const discount = input.discount ? toCents(input.discount) : 0n
  if (subtotal > MAX_CENTS) throw bad('items', 'This sale is too large to record.')
  if (discount > subtotal) throw bad('discount', 'Discount cannot be more than the subtotal')

  let saleId
  for (let attempt = 0; attempt < 5 && !saleId; attempt += 1) {
    try {
      const [result] = await db.execute(
        `INSERT INTO sales (business_id, reference, customer_id, recorded_by, subtotal, discount_amount, total,
                            payment_method, payment_reference, idempotency_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          businessId,
          newReference(),
          input.customerId ?? null,
          user.id,
          fromCents(subtotal),
          fromCents(discount),
          fromCents(subtotal - discount),
          input.paymentMethod,
          input.paymentReference ?? null,
          input.idempotencyKey,
        ],
      )
      saleId = result.insertId
    } catch (error) {
      if (!(error.code === 'ER_DUP_ENTRY' && error.message.includes('uq_sales_reference'))) throw error
    }
  }
  if (!saleId) throw new Error('Could not create a unique sale reference.')

  for (const l of lines) {
    await db.execute(
      `INSERT INTO sale_items (business_id, sale_id, item_id, item_name, item_type, quantity,
                               unit_price, unit_cost, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        businessId,
        saleId,
        l.item.id,
        l.item.name,
        l.item.item_type,
        l.quantity,
        fromCents(l.unit),
        l.item.purchase_cost ?? '0.00', // an unknown cost counts as 0
        fromCents(l.lineTotal),
      ],
    )
    if (l.tracked) {
      const [update] = await db.execute(
        'UPDATE items SET quantity = quantity - ? WHERE id = ? AND business_id = ? AND quantity >= ?',
        [l.quantity, l.item.id, businessId, l.quantity],
      )
      if (update.affectedRows !== 1) throw new HttpError(409, `Not enough stock for ${l.item.name}.`)
    }
  }
  // Every stock change is written down, in the same transaction as the sale.
  for (const l of lines.filter((x) => x.tracked)) {
    await db.execute(
      `INSERT INTO inventory_movements (business_id, item_id, movement_type, quantity_change,
                                        quantity_after, reason, reference_type, reference_id, created_by)
       VALUES (?, ?, 'sale', ?, ?, ?, 'sale', ?, ?)`,
      [businessId, l.item.id, -l.quantity, l.item.quantity - l.quantity, 'Sale', saleId, user.id],
    )
  }
  return saleId
}

/** Returns { sale, created }. Sending the same idempotency key again returns the first sale. */
export async function createSale(businessId, user, role, input) {
  const replay = async (existing) => {
    if (existing.recorded_by !== user.id) throw new HttpError(409, 'That sale key was already used.')
    return { sale: await getSale(businessId, user, role, existing.id), created: false }
  }
  const existing = await findByKey(businessId, input.idempotencyKey)
  if (existing) return replay(existing)

  if (input.discount && toCents(input.discount) > 0n && !SALES_VIEW_ALL.includes(role)) {
    throw new HttpError(403, 'Your role cannot give discounts.')
  }
  const wanted = new Map()
  for (const { itemId, quantity } of input.items) wanted.set(itemId, (wanted.get(itemId) ?? 0) + quantity)
  if ([...wanted.values()].some((q) => q > 10000)) throw bad('items', 'Too many of one item')

  try {
    const saleId = await withTransaction((db) => record(db, businessId, user, wanted, input))
    return { sale: await getSale(businessId, user, role, saleId), created: true }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY' && error.message.includes('uq_sales_key')) {
      const again = await findByKey(businessId, input.idempotencyKey)
      if (again) return replay(again)
    }
    throw error
  }
}

export async function listSales(businessId, user, role, query) {
  const { timezone } = await getSettings(businessId)
  const where = scope(user, role)
  const conditions = ['s.business_id = ?']
  const values = [businessId, ...where.values]
  if (where.sql) conditions.push('s.recorded_by = ?')
  if (query.from) {
    conditions.push('s.sale_date >= ?')
    values.push(startOfDay(query.from, timezone))
  }
  if (query.to) {
    conditions.push('s.sale_date < ?')
    values.push(startOfDay(nextDate(query.to), timezone))
  }
  if (query.customerId) {
    conditions.push('s.customer_id = ?')
    values.push(query.customerId)
  }
  if (query.paymentMethod) {
    conditions.push('s.payment_method = ?')
    values.push(query.paymentMethod)
  }
  const clause = conditions.join(' AND ')
  const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM sales s WHERE ${clause}`, values)
  const [rows] = await pool.query(
    `SELECT ${COLUMNS},
            (SELECT COUNT(*) FROM sale_items si WHERE si.business_id = s.business_id AND si.sale_id = s.id) AS itemCount
       ${FROM} WHERE ${clause} ORDER BY s.sale_date DESC, s.id DESC LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, page: query.page, pageSize: PAGE_SIZE }
}

// Totals of completed sales (revenue, not profit), by the business's own calendar.
export async function getSummary(businessId) {
  const { timezone } = await getSettings(businessId)
  const today = todayIn(timezone)
  const starts = {
    today: startOfDay(today, timezone),
    week: startOfDay(weekStart(today), timezone),
    month: startOfDay(monthStart(today), timezone),
  }
  const result = {}
  for (const [name, start] of Object.entries(starts)) {
    const [[row]] = await pool.execute(
      `SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS count
         FROM sales WHERE business_id = ? AND status = 'completed' AND sale_date >= ?`,
      [businessId, start],
    )
    result[name] = { total: String(row.total), count: row.count }
  }
  return result
}
