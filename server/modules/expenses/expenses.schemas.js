import { z } from 'zod'
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS } from '../../config/expenses.js'
import { money } from '../items/items.schemas.js'
import { dateText } from '../sales/sales.schemas.js'

const expenseDate = dateText.refine((v) => v >= '2000-01-01', 'Date is too old').refine(
  (v) => v <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  'Date cannot be in the future',
)

const fields = {
  description: z.string().trim().min(2, 'Describe the expense').max(200),
  category: z.enum(EXPENSE_CATEGORIES, 'Choose a category'),
  amount: money.refine((v) => Number(v) > 0, 'Amount must be more than zero'),
  expenseDate,
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  notes: z.string().trim().max(1000).optional(),
}

// PUT replaces the fields: optional ones that are left out are cleared.
export const expenseSchema = z.strictObject(fields)

export const reverseSchema = z.strictObject({ reason: z.string().trim().min(3, 'Give a short reason').max(300) })

export const expenseListSchema = z.strictObject({
  from: dateText.optional(),
  to: dateText.optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  status: z.enum(['recorded', 'reversed']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
