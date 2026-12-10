import { describe, expect, it } from 'vitest'
import { modulesFor } from '../../config/categories.js'
import { loginSchema, registerSchema } from '../../modules/auth/auth.schemas.js'
import { createBusinessSchema } from '../../modules/businesses/businesses.schemas.js'
import { createItemSchema, updateItemSchema } from '../../modules/items/items.schemas.js'
import { createSaleSchema } from '../../modules/sales/sales.schemas.js'
import { fromCents, toCents } from '../../utils/money.js'
import { monthStart, nextDate, startOfDay, todayIn, weekStart } from '../../utils/time.js'

const person = {
  fullName: 'Amina Otieno',
  email: 'Amina@Example.com ',
  password: 'a-good-password',
  acceptTerms: true,
}

describe('registration rules', () => {
  it('tidies the email address', () => {
    expect(registerSchema.parse(person).email).toBe('amina@example.com')
  })

  it.each([
    ['a short password', { password: 'short' }],
    ['a password over 72 bytes', { password: 'é'.repeat(37) }],
    ['a bad email', { email: 'nope' }],
    ['unaccepted terms', { acceptTerms: false }],
    ['an attempt to set a role', { role: 'platform_admin' }],
    ['an attempt to set isPlatformAdmin', { isPlatformAdmin: true }],
  ])('rejects %s', (_, change) => {
    expect(registerSchema.safeParse({ ...person, ...change }).success).toBe(false)
  })

  it('requires a password to log in', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false)
  })
})

describe('business rules', () => {
  const shop = { name: 'Bahari Mart', category: 'retail', phone: '0712 345 678', location: 'Nyali' }

  it('defaults the currency to KES', () => {
    expect(createBusinessSchema.parse(shop).currency).toBe('KES')
  })

  it('rejects a malformed category', () => {
    expect(createBusinessSchema.safeParse({ ...shop, category: 'Not a key!' }).success).toBe(false)
  })

  it('includes the inventory module only when inventory is on', () => {
    expect(modulesFor(true).includes('inventory')).toBe(true)
    expect(modulesFor(false).includes('inventory')).toBe(false)
  })
})

describe('item rules', () => {
  const base = { type: 'product', name: 'Sugar 1kg', sellingPrice: '210.50' }

  it('accepts exact money amounts', () => {
    expect(createItemSchema.parse(base).sellingPrice).toBe('210.50')
    expect(createItemSchema.parse({ ...base, sellingPrice: 250 }).sellingPrice).toBe('250')
  })

  it.each([
    ['a negative price', { sellingPrice: '-5' }],
    ['three decimal places', { sellingPrice: '10.999' }],
    ['text as a price', { sellingPrice: 'abc' }],
    ['a negative cost', { purchaseCost: '-1' }],
    ['a negative quantity', { quantity: -1 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a business_id in the body', { business_id: 2 }],
    ['an unknown type', { type: 'house' }],
  ])('rejects %s', (_, change) => {
    expect(createItemSchema.safeParse({ ...base, ...change }).success).toBe(false)
  })

  it('does not let an update change the type or stock', () => {
    const update = { name: 'Sugar', sellingPrice: '200' }
    expect(updateItemSchema.safeParse(update).success).toBe(true)
    expect(updateItemSchema.safeParse({ ...update, type: 'service' }).success).toBe(false)
    expect(updateItemSchema.safeParse({ ...update, quantity: 99 }).success).toBe(false)
  })
})

describe('money and dates', () => {
  it('converts amounts exactly', () => {
    expect(String(toCents('210.50'))).toBe('21050')
    expect(String(toCents('5'))).toBe('500')
    expect(String(toCents('0.5'))).toBe('50')
    expect(fromCents(toCents('1131.50') - toCents('31.5'))).toBe('1100.00')
    expect(fromCents(5n)).toBe('0.05')
    expect(fromCents(toCents('0.10') * 3n)).toBe('0.30')
  })

  it('refuses text that is not an amount', () => {
    for (const bad of ['-1', '1.234', 'abc', '']) {
      let failed = false
      try {
        toCents(bad)
      } catch {
        failed = true
      }
      expect(failed).toBe(true)
    }
  })

  it('finds the start of a day in Nairobi (UTC+3)', () => {
    expect(startOfDay('2026-12-09', 'Africa/Nairobi').toISOString()).toBe('2026-12-08T21:00:00.000Z')
    expect(startOfDay('2026-12-09', 'UTC').toISOString()).toBe('2026-12-09T00:00:00.000Z')
    expect(nextDate('2026-12-31')).toBe('2027-01-01')
  })

  it('finds the week and month start', () => {
    expect(weekStart('2026-12-09')).toBe('2026-12-07') // a Wednesday
    expect(weekStart('2026-12-13')).toBe('2026-12-07') // a Sunday
    expect(monthStart('2026-12-09')).toBe('2026-12-01')
    expect(todayIn('Africa/Nairobi', new Date('2026-12-09T22:30:00Z'))).toBe('2026-12-10')
  })

  it('accepts only item ids and quantities in a sale', () => {
    const sale = { idempotencyKey: '3f2b8c1e-7d4a-4b9e-9a51-2c6f0e8d1a47', paymentMethod: 'cash', items: [{ itemId: 1, quantity: 2 }] }
    expect(createSaleSchema.safeParse(sale).success).toBe(true)
    expect(createSaleSchema.safeParse({ ...sale, total: '1' }).success).toBe(false)
    expect(createSaleSchema.safeParse({ ...sale, items: [{ itemId: 1, quantity: 2, unitPrice: '1' }] }).success).toBe(false)
    expect(createSaleSchema.safeParse({ ...sale, items: [{ itemId: 1, quantity: 0 }] }).success).toBe(false)
    expect(createSaleSchema.safeParse({ ...sale, idempotencyKey: 'abc' }).success).toBe(false)
    expect(createSaleSchema.safeParse({ ...sale, discount: '-1' }).success).toBe(false)
  })
})
