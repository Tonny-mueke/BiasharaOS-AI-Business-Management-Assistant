import { z } from 'zod'
import { SALE_PAYMENT_METHODS } from '../../config/expenses.js'
import { money } from '../items/items.schemas.js'

export const dateText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((v) => {
    const date = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v
  }, 'Not a real date')

// The browser sends only item ids and quantities. Prices and totals come from the server.
const line = z.strictObject({
  itemId: z.int().positive(),
  quantity: z.int('Enter a whole number').min(1, 'At least 1').max(10000, 'Too many'),
})

export const createSaleSchema = z.strictObject({
  idempotencyKey: z.uuid(),
  items: z.array(line).min(1, 'Add at least one item').max(50, 'Too many different items'),
  customerId: z.int().positive().optional(),
  discount: money.optional(),
  paymentMethod: z.enum(SALE_PAYMENT_METHODS, 'Choose a payment method'),
  paymentReference: z.string().trim().min(1).max(60).optional(),
})

export const saleListSchema = z.strictObject({
  from: dateText.optional(),
  to: dateText.optional(),
  paymentMethod: z.enum(SALE_PAYMENT_METHODS).optional(),
  customerId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
