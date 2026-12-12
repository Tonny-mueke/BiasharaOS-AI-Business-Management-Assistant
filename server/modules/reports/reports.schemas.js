import { z } from 'zod'
import { dateText } from '../sales/sales.schemas.js'

// Dates are calendar days in the business's own time zone, both ends included.
export const rangeSchema = z.strictObject({
  from: dateText.optional(),
  to: dateText.optional(),
})
