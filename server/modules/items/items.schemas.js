import { z } from 'zod'

// Money is handled as text such as "250.50" so it never passes through floating point.
export const money = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount like 250 or 250.50 (not negative)'))

const count = z.int('Enter a whole number').min(0, 'Cannot be negative').max(1_000_000, 'Too large')

const fields = {
  name: z.string().trim().min(2, 'Enter a name').max(150),
  description: z.string().trim().max(1000).optional(),
  sku: z.string().trim().min(1).max(60).optional(),
  categoryId: z.int().positive().optional(),
  sellingPrice: money,
  purchaseCost: money.optional(),
  reorderLevel: count.optional(),
  durationMinutes: z.int('Enter whole minutes').min(1).max(1440).optional(),
}

// strictObject rejects unknown fields such as business_id.
export const createItemSchema = z.strictObject({
  type: z.enum(['product', 'service'], 'Choose product or service'),
  ...fields,
  quantity: count.optional(),
})

// The type and the stock quantity cannot be changed here. Quantity changes are
// recorded as stock movements (Phase 5).
export const updateItemSchema = z.strictObject(fields)

export const itemStatusSchema = z.strictObject({ status: z.enum(['active', 'inactive']) })

export const itemListSchema = z.strictObject({
  search: z.string().trim().max(100).optional(),
  type: z.enum(['product', 'service']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  lowStock: z.literal('true').optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})

export const itemCategorySchema = z.strictObject({
  name: z.string().trim().min(2, 'Enter a name').max(80),
})
