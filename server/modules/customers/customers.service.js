import { pool } from '../../config/db.js'
import { SALES_VIEW_ALL } from '../../config/roles.js'
import { HttpError } from '../../utils/http.js'

const PAGE_SIZE = 20
const COLUMNS = `c.id, c.name, c.phone, c.email, c.notes, c.status,
  c.created_at AS createdAt, c.updated_at AS updatedAt`

// Spending figures are for owners and managers. Cashiers see who the customer is, nothing more.
const STATS = `(SELECT COALESCE(SUM(s.total), 0) FROM sales s
                 WHERE s.business_id = c.business_id AND s.customer_id = c.id AND s.status = 'completed') AS totalSpent,
               (SELECT COUNT(*) FROM sales s
                 WHERE s.business_id = c.business_id AND s.customer_id = c.id AND s.status = 'completed') AS saleCount,
               (SELECT MAX(s.sale_date) FROM sales s
                 WHERE s.business_id = c.business_id AND s.customer_id = c.id AND s.status = 'completed') AS lastPurchase`

function shape(row, role) {
  if (!SALES_VIEW_ALL.includes(role)) {
    delete row.totalSpent
    delete row.saleCount
    delete row.lastPurchase
  } else {
    row.totalSpent = String(row.totalSpent)
  }
  return row
}

function duplicatePhone(error) {
  if (error.code === 'ER_DUP_ENTRY') {
    return new HttpError(409, 'Another customer already uses that phone number.', [
      { field: 'phone', message: 'Already used' },
    ])
  }
  return error
}

export async function getCustomer(businessId, role, id) {
  const stats = SALES_VIEW_ALL.includes(role) ? `, ${STATS}` : ''
  const [rows] = await pool.execute(`SELECT ${COLUMNS}${stats} FROM customers c WHERE c.business_id = ? AND c.id = ?`, [
    businessId,
    id,
  ])
  if (!rows[0]) throw new HttpError(404, 'Customer not found.')
  return shape(rows[0], role)
}

export async function listCustomers(businessId, role, query) {
  const where = ['c.business_id = ?']
  const values = [businessId]
  if (query.search) {
    const like = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
    where.push('(c.name LIKE ? OR c.phone LIKE ?)')
    values.push(like, like)
  }
  if (query.status) (where.push('c.status = ?'), values.push(query.status))
  const clause = where.join(' AND ')
  const stats = SALES_VIEW_ALL.includes(role) ? `, ${STATS}` : ''
  const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM customers c WHERE ${clause}`, values)
  const [rows] = await pool.query(
    `SELECT ${COLUMNS}${stats} FROM customers c WHERE ${clause} ORDER BY c.name, c.id LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  )
  return { items: rows.map((r) => shape(r, role)), total: count.total, page: query.page, pageSize: PAGE_SIZE }
}

export async function createCustomer(businessId, role, input) {
  try {
    const [result] = await pool.execute(
      'INSERT INTO customers (business_id, name, phone, email, notes) VALUES (?, ?, ?, ?, ?)',
      [businessId, input.name, input.phone ?? null, input.email ?? null, input.notes ?? null],
    )
    return getCustomer(businessId, role, result.insertId)
  } catch (error) {
    throw duplicatePhone(error)
  }
}

// Replaces the editable fields: optional fields that are left out are cleared.
export async function updateCustomer(businessId, role, id, input) {
  await getCustomer(businessId, role, id)
  try {
    await pool.execute(
      'UPDATE customers SET name = ?, phone = ?, email = ?, notes = ? WHERE id = ? AND business_id = ?',
      [input.name, input.phone ?? null, input.email ?? null, input.notes ?? null, id, businessId],
    )
  } catch (error) {
    throw duplicatePhone(error)
  }
  return getCustomer(businessId, role, id)
}

// Customers are deactivated, never deleted, so their past sales keep a name.
export async function setCustomerStatus(businessId, role, id, status) {
  const [result] = await pool.execute('UPDATE customers SET status = ? WHERE id = ? AND business_id = ?', [
    status,
    id,
    businessId,
  ])
  if (!result.affectedRows) throw new HttpError(404, 'Customer not found.')
  return getCustomer(businessId, role, id)
}

/** A customer's own sales, newest first. Owners and managers only (route-enforced). */
export async function listCustomerSales(businessId, id, page) {
  await getCustomer(businessId, 'owner', id)
  const [[count]] = await pool.execute(
    'SELECT COUNT(*) AS total FROM sales WHERE business_id = ? AND customer_id = ?',
    [businessId, id],
  )
  const [rows] = await pool.query(
    `SELECT s.id, s.reference, s.sale_date AS saleDate, s.total, s.payment_method AS paymentMethod, s.status
       FROM sales s WHERE s.business_id = ? AND s.customer_id = ?
      ORDER BY s.sale_date DESC, s.id DESC LIMIT ? OFFSET ?`,
    [businessId, id, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, page, pageSize: PAGE_SIZE }
}
