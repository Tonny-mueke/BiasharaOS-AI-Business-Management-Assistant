import { pool } from '../../config/db.js'
import { HttpError } from '../../utils/http.js'
import { monthStart, todayIn } from '../../utils/time.js'
import { getSettings } from '../businesses/businesses.service.js'

const PAGE_SIZE = 20
const COLUMNS = `e.id, e.description, e.category, e.amount, DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expenseDate,
  e.payment_method AS paymentMethod, e.notes, e.status, e.reversed_at AS reversedAt,
  e.reversal_reason AS reversalReason, e.created_at AS createdAt, u.full_name AS createdBy`
const FROM = 'FROM expenses e JOIN users u ON u.id = e.created_by'

export async function getExpense(businessId, id) {
  const [rows] = await pool.execute(`SELECT ${COLUMNS} ${FROM} WHERE e.business_id = ? AND e.id = ?`, [businessId, id])
  if (!rows[0]) throw new HttpError(404, 'Expense not found.')
  return rows[0]
}

export async function listExpenses(businessId, query) {
  const conditions = ['e.business_id = ?']
  const values = [businessId]
  if (query.from) (conditions.push('e.expense_date >= ?'), values.push(query.from))
  if (query.to) (conditions.push('e.expense_date <= ?'), values.push(query.to))
  if (query.category) (conditions.push('e.category = ?'), values.push(query.category))
  if (query.status) (conditions.push('e.status = ?'), values.push(query.status))
  const clause = conditions.join(' AND ')

  const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM expenses e WHERE ${clause}`, values)
  const [[sum]] = await pool.query(
    `SELECT COALESCE(SUM(e.amount), 0) AS recordedTotal FROM expenses e WHERE ${clause} AND e.status = 'recorded'`,
    values,
  )
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} ${FROM} WHERE ${clause} ORDER BY e.expense_date DESC, e.id DESC LIMIT ? OFFSET ?`,
    [...values, PAGE_SIZE, (query.page - 1) * PAGE_SIZE],
  )
  return { items: rows, total: count.total, recordedTotal: String(sum.recordedTotal), page: query.page, pageSize: PAGE_SIZE }
}

export async function createExpense(businessId, userId, input) {
  const [result] = await pool.execute(
    `INSERT INTO expenses (business_id, description, category, amount, expense_date, payment_method, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [businessId, input.description, input.category, input.amount, input.expenseDate, input.paymentMethod ?? null, input.notes ?? null, userId],
  )
  return getExpense(businessId, result.insertId)
}

async function requireRecorded(businessId, id) {
  const expense = await getExpense(businessId, id)
  if (expense.status !== 'recorded') throw new HttpError(409, 'This expense has been reversed and cannot be changed.')
}

export async function updateExpense(businessId, id, input) {
  await requireRecorded(businessId, id)
  await pool.execute(
    `UPDATE expenses SET description = ?, category = ?, amount = ?, expense_date = ?, payment_method = ?, notes = ?
      WHERE id = ? AND business_id = ? AND status = 'recorded'`,
    [input.description, input.category, input.amount, input.expenseDate, input.paymentMethod ?? null, input.notes ?? null, id, businessId],
  )
  return getExpense(businessId, id)
}

// Expenses are reversed, never deleted: the record stays, marked with who and why.
export async function reverseExpense(businessId, userId, id, { reason }) {
  await requireRecorded(businessId, id)
  await pool.execute(
    `UPDATE expenses SET status = 'reversed', reversed_at = CURRENT_TIMESTAMP, reversed_by = ?, reversal_reason = ?
      WHERE id = ? AND business_id = ? AND status = 'recorded'`,
    [userId, reason, id, businessId],
  )
  return getExpense(businessId, id)
}

export async function getSummary(businessId) {
  const { timezone } = await getSettings(businessId)
  const from = monthStart(todayIn(timezone))
  const [[row]] = await pool.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
       FROM expenses WHERE business_id = ? AND status = 'recorded' AND expense_date >= ?`,
    [businessId, from],
  )
  return { month: { total: String(row.total), count: row.count } }
}
