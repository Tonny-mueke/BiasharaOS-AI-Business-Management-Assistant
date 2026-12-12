import { z } from 'zod'

// Kenyan numbers are usually written 0712 345 678 or +254 712 345 678. Spaces are removed.
const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{9,15}$/, 'Enter a phone number like 0712345678'))

const fields = {
  name: z.string().trim().min(2, 'Enter a name').max(120),
  phone: phone.optional(),
  email: z.email('Enter a valid email address').max(190).optional(),
  notes: z.string().trim().max(500).optional(),
}

// strictObject rejects unknown fields such as business_id.
export const customerSchema = z.strictObject(fields)
export const customerStatusSchema = z.strictObject({ status: z.enum(['active', 'inactive']) })

export const customerListSchema = z.strictObject({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
