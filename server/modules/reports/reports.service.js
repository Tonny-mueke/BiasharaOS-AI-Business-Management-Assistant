import { pool } from '../../config/db.js'
import { HttpError } from '../../utils/http.js'
import { fromSignedCents, sumToCents } from '../../utils/money.js'
import { monthStart, nextDate, startOfDay, todayIn } from '../../utils/time.js'
import { getSettings } from '../businesses/businesses.service.js'

export const MAX_DAYS = 366
const MAX_EXPORT_ROWS = 50_000

const bad = (field, message) => new HttpError(400, 'Please check the information you entered.', [{ field, message }])
const days = (from, to) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1

/** Fills in the defaults (this month so far) and checks the dates make sense. */
export async function resolveRange(businessId, query) {
  const { timezone, inventoryEnabled } = await getSettings(businessId)
  const today = todayIn(timezone)
  const to = query.to ?? today
  const from = query.from ?? (query.to ? monthStart(query.to) : monthStart(today))
  if (from > to) throw bad('from', 'The start date must not be after the end date')
  if (days(from, to) > MAX_DAYS) throw bad('to', `Choose a period of at most ${MAX_DAYS} days`)
  return {
    from,
    to,
    timezone,
    inventoryEnabled,
    start: startOfDay(from, timezone),
    end: startOfDay(nextDate(to), timezone),
  }
}

const money = (value) => String(value ?? 0)

/**
 * Everything the Reports page shows. Revenue is what customers paid after discounts.
 * It is not profit: gross profit = revenue - cost of goods sold, and the operating
 * profit estimate = gross profit - recorded expenses.
 */
export async function getReport(businessId, query) {
  const range = await resolveRange(businessId, query)
  const { from, to, timezone, start, end } = range
  const salesWhere = "s.business_id = ? AND s.status = 'completed' AND s.sale_date >= ? AND s.sale_date < ?"
  const salesValues = [businessId, start, end]

  const [[sales]] = await pool.execute(
    `SELECT COUNT(*) AS count, COALESCE(SUM(s.total), 0) AS revenue, COALESCE(SUM(s.discount_amount), 0) AS discounts
       FROM sales s WHERE ${salesWhere}`,
    salesValues,
  )
  const [[cost]] = await pool.execute(
    `SELECT COALESCE(SUM(si.unit_cost * si.quantity), 0) AS cogs
       FROM sale_items si JOIN sales s ON s.business_id = si.business_id AND s.id = si.sale_id
      WHERE ${salesWhere}`,
    salesValues,
  )
  const [[missing]] = await pool.execute(
    `SELECT COUNT(DISTINCT si.item_id) AS n
       FROM sale_items si
       JOIN sales s ON s.business_id = si.business_id AND s.id = si.sale_id
       JOIN items i ON i.business_id = si.business_id AND i.id = si.item_id
      WHERE ${salesWhere} AND si.item_type = 'product' AND i.purchase_cost IS NULL`,
    salesValues,
  )
  const [[spent]] = await pool.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
       FROM expenses WHERE business_id = ? AND status = 'recorded' AND expense_date BETWEEN ? AND ?`,
    [businessId, from, to],
  )

  const revenue = sumToCents(sales.revenue)
  const gross = revenue - sumToCents(cost.cogs)
  const operating = gross - sumToCents(spent.total)
  const count = Number(sales.count)
  const totals = {
    salesCount: count,
    revenue: money(sales.revenue),
    discounts: money(sales.discounts),
    averageSale: count ? fromSignedCents(revenue / BigInt(count)) : '0.00',
    costOfGoodsSold: money(cost.cogs),
    grossProfit: fromSignedCents(gross),
    expenses: money(spent.total),
    expenseCount: Number(spent.count),
    operatingProfitEstimate: fromSignedCents(operating),
    productsWithoutCost: Number(missing.n),
  }

  // One row per calendar day of the business, including days with no sales.
  const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const [saleRows] = await pool.execute(`SELECT s.sale_date AS at, s.total FROM sales s WHERE ${salesWhere}`, salesValues)
  const [expenseRows] = await pool.execute(
    `SELECT DATE_FORMAT(expense_date, '%Y-%m-%d') AS day, SUM(amount) AS total
       FROM expenses WHERE business_id = ? AND status = 'recorded' AND expense_date BETWEEN ? AND ?
      GROUP BY expense_date`,
    [businessId, from, to],
  )
  const perDay = new Map()
  for (let day = from; day <= to; day = nextDate(day)) perDay.set(day, { date: day, revenue: 0n, sales: 0, expenses: 0n })
  for (const row of saleRows) {
    const entry = perDay.get(dayOf.format(row.at))
    if (entry) {
      entry.revenue += sumToCents(row.total)
      entry.sales += 1
    }
  }
  for (const row of expenseRows) {
    const entry = perDay.get(row.day)
    if (entry) entry.expenses = sumToCents(row.total)
  }
  const trend = [...perDay.values()].map((d) => ({
    date: d.date,
    revenue: fromSignedCents(d.revenue),
    sales: d.sales,
    expenses: fromSignedCents(d.expenses),
  }))

  const [topItems] = await pool.execute(
    `SELECT si.item_id AS itemId, si.item_name AS name, SUM(si.quantity) AS quantity,
            SUM(si.line_total) AS salesValue, SUM(si.unit_cost * si.quantity) AS cost
       FROM sale_items si JOIN sales s ON s.business_id = si.business_id AND s.id = si.sale_id
      WHERE ${salesWhere}
      GROUP BY si.item_id, si.item_name ORDER BY SUM(si.line_total) DESC, si.item_id LIMIT 10`,
    salesValues,
  )
  const [paymentMethods] = await pool.execute(
    `SELECT s.payment_method AS method, COUNT(*) AS count, SUM(s.total) AS total
       FROM sales s WHERE ${salesWhere} GROUP BY s.payment_method ORDER BY SUM(s.total) DESC`,
    salesValues,
  )
  const [expensesByCategory] = await pool.execute(
    `SELECT category, COUNT(*) AS count, SUM(amount) AS total
       FROM expenses WHERE business_id = ? AND status = 'recorded' AND expense_date BETWEEN ? AND ?
      GROUP BY category ORDER BY SUM(amount) DESC`,
    [businessId, from, to],
  )
  let lowStock = []
  if (range.inventoryEnabled) {
    ;[lowStock] = await pool.execute(
      `SELECT id, name, quantity, reorder_level AS reorderLevel FROM items
        WHERE business_id = ? AND item_type = 'product' AND status = 'active' AND quantity <= reorder_level
        ORDER BY quantity, name LIMIT 10`,
      [businessId],
    )
  }

  return {
    period: { from, to, timezone },
    totals,
    trend,
    topItems: topItems.map((r) => ({
      itemId: r.itemId,
      name: r.name,
      quantity: Number(r.quantity),
      salesValue: money(r.salesValue),
      grossProfit: fromSignedCents(sumToCents(r.salesValue) - sumToCents(r.cost)),
    })),
    paymentMethods: paymentMethods.map((r) => ({ method: r.method, count: Number(r.count), total: money(r.total) })),
    expensesByCategory: expensesByCategory.map((r) => ({ category: r.category, count: Number(r.count), total: money(r.total) })),
    lowStock,
  }
}

// ---- CSV exports -------------------------------------------------------------------------

function tooMany(rows) {
  if (rows.length > MAX_EXPORT_ROWS) throw bad('to', 'That period has too many rows to export. Choose a shorter one.')
}

export async function exportSales(businessId, query) {
  const { from, to, timezone, start, end } = await resolveRange(businessId, query)
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    dateStyle: 'short',
    timeStyle: 'medium',
  })
  const [rows] = await pool.execute(
    `SELECT s.reference, s.sale_date AS at, c.name AS customer, u.full_name AS staff, s.payment_method,
            s.payment_reference, s.status, s.subtotal, s.discount_amount, s.total
       FROM sales s JOIN users u ON u.id = s.recorded_by
       LEFT JOIN customers c ON c.business_id = s.business_id AND c.id = s.customer_id
      WHERE s.business_id = ? AND s.sale_date >= ? AND s.sale_date < ?
      ORDER BY s.sale_date, s.id LIMIT ${MAX_EXPORT_ROWS + 1}`,
    [businessId, start, end],
  )
  tooMany(rows)
  return {
    filename: `sales_${from}_to_${to}.csv`,
    headers: ['Reference', 'Date and time', 'Customer', 'Recorded by', 'Payment method', 'Payment reference', 'Status', 'Subtotal', 'Discount', 'Total'],
    rows: rows.map((r) => [r.reference, local.format(r.at), r.customer, r.staff, r.payment_method, r.payment_reference, r.status, r.subtotal, r.discount_amount, r.total]),
  }
}

export async function exportExpenses(businessId, query) {
  const { from, to } = await resolveRange(businessId, query)
  const [rows] = await pool.execute(
    `SELECT DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS day, e.description, e.category, e.amount, e.payment_method,
            e.status, e.reversal_reason, e.notes, u.full_name AS staff
       FROM expenses e JOIN users u ON u.id = e.created_by
      WHERE e.business_id = ? AND e.expense_date BETWEEN ? AND ?
      ORDER BY e.expense_date, e.id LIMIT ${MAX_EXPORT_ROWS + 1}`,
    [businessId, from, to],
  )
  tooMany(rows)
  return {
    filename: `expenses_${from}_to_${to}.csv`,
    headers: ['Date', 'Description', 'Category', 'Amount', 'Payment method', 'Status', 'Reversal reason', 'Notes', 'Recorded by'],
    rows: rows.map((r) => [r.day, r.description, r.category, r.amount, r.payment_method, r.status, r.reversal_reason, r.notes, r.staff]),
  }
}

export async function exportInventory(businessId) {
  const { inventoryEnabled } = await getSettings(businessId)
  if (!inventoryEnabled) throw new HttpError(409, 'Stock tracking is off for this business.')
  const [rows] = await pool.execute(
    `SELECT i.name, i.sku, c.name AS category, i.quantity, i.reorder_level, i.purchase_cost, i.selling_price, i.status
       FROM items i LEFT JOIN item_categories c ON c.business_id = i.business_id AND c.id = i.category_id
      WHERE i.business_id = ? AND i.item_type = 'product' ORDER BY i.name, i.id LIMIT ${MAX_EXPORT_ROWS + 1}`,
    [businessId],
  )
  tooMany(rows)
  return {
    filename: 'stock.csv',
    headers: ['Product', 'SKU', 'Category', 'In stock', 'Reorder level', 'Cost', 'Selling price', 'Status'],
    rows: rows.map((r) => [r.name, r.sku, r.category, r.quantity, r.reorder_level, r.purchase_cost, r.selling_price, r.status]),
  }
}
