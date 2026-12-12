import { z } from 'zod'

export const adjustmentSchema = z.strictObject({
  itemId: z.int().positive(),
  direction: z.enum(['in', 'out'], 'Choose add or reduce'),
  quantity: z.int('Enter a whole number').min(1, 'At least 1').max(1_000_000, 'Too large'),
  // A reason is required so every change can be explained later.
  reason: z.string().trim().min(3, 'Give a short reason').max(200),
})

export const movementListSchema = z.strictObject({
  itemId: z.coerce.number().int().positive().optional(),
  type: z.enum(['opening', 'sale', 'adjustment_in', 'adjustment_out']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
