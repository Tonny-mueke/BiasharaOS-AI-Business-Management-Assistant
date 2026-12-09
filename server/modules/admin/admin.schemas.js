import { z } from 'zod'
import { categoryKey, createBusinessSchema } from '../businesses/businesses.schemas.js'

const page = z.coerce.number().int().min(1).max(10000).default(1)
const status = z.enum(['active', 'suspended', 'inactive'])

export const businessListSchema = z.strictObject({
  search: z.string().trim().max(100).optional(),
  status: status.optional(),
  category: categoryKey.optional(),
  page,
})

export const pageSchema = z.strictObject({ page })

export const statusSchema = z
  .strictObject({ status, reason: z.string().trim().max(300).optional() })
  .refine((v) => v.status === 'active' || (v.reason?.length ?? 0) >= 3, {
    message: 'Give a short reason',
    path: ['reason'],
  })

export const adminBusinessSchema = createBusinessSchema.extend({
  ownerEmail: z.string().trim().toLowerCase().max(190).pipe(z.email('Enter the owner’s email')),
})

const categoryFields = {
  label: z.string().trim().min(2).max(80),
  sells: z.enum(['products', 'services', 'both']),
  inventoryEnabled: z.boolean(),
  itemLabel: z.string().trim().min(2).max(60),
  active: z.boolean(),
}

const noStockForServices = [
  (v) => !(v.sells === 'services' && v.inventoryEnabled),
  { message: 'A service-only category cannot use inventory', path: ['inventoryEnabled'] },
]

export const newCategorySchema = z
  .strictObject({ key: categoryKey, ...categoryFields })
  .refine(...noStockForServices)

export const categorySchema = z.strictObject(categoryFields).refine(...noStockForServices)
