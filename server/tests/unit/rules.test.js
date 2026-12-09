import { describe, expect, it } from 'vitest'
import { modulesFor } from '../../config/categories.js'
import { loginSchema, registerSchema } from '../../modules/auth/auth.schemas.js'
import { createBusinessSchema } from '../../modules/businesses/businesses.schemas.js'
import { createItemSchema, updateItemSchema } from '../../modules/items/items.schemas.js'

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
