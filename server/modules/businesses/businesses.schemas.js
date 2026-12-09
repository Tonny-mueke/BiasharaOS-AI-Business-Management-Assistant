import { z } from 'zod'
import { phone } from '../auth/auth.schemas.js'

const profile = {
  name: z.string().trim().min(2, 'Enter the business name').max(150),
  description: z.string().trim().max(1000).optional(),
  phone,
  email: z.string().trim().toLowerCase().max(190).pipe(z.email()).optional(),
  location: z.string().trim().min(2, 'Enter the location').max(190),
  county: z.string().trim().max(80).optional(),
}

export const categoryKey = z.string().regex(/^[a-z0-9_]{2,40}$/, 'Choose a business category')

export const createBusinessSchema = z.strictObject({
  ...profile,
  category: categoryKey,
  currency: z.string().regex(/^[A-Z]{3}$/, 'Use a 3-letter code such as KES').default('KES'),
})

// PUT replaces the profile: optional fields that are left out are cleared.
// Category and currency are fixed after creation for now.
export const updateBusinessSchema = z.strictObject(profile)

function isTimeZone(value) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const updateSettingsSchema = z.strictObject({
  inventoryEnabled: z.boolean(),
  timezone: z.string().max(64).refine(isTimeZone, 'Unknown time zone'),
})
