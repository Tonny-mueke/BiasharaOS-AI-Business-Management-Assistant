import { z } from 'zod'
import { dateText } from '../sales/sales.schemas.js'

export const askSchema = z.strictObject({
  question: z.string().trim().min(3, 'Ask a question').max(500, 'Keep the question under 500 characters'),
  from: dateText.optional(),
  to: dateText.optional(),
})
