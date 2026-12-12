import { afterEach, describe, expect, it, vi } from 'vitest'
import { modulesFor } from '../../config/categories.js'
import { loginSchema, registerSchema } from '../../modules/auth/auth.schemas.js'
import { createBusinessSchema } from '../../modules/businesses/businesses.schemas.js'
import { createItemSchema, updateItemSchema } from '../../modules/items/items.schemas.js'
import { createSaleSchema, saleListSchema } from '../../modules/sales/sales.schemas.js'
import { AiUnavailableError, complete } from '../../modules/ai/ai.providers.js'
import { customerSchema } from '../../modules/customers/customers.schemas.js'
import { adjustmentSchema } from '../../modules/inventory/inventory.schemas.js'
import { rangeSchema } from '../../modules/reports/reports.schemas.js'
import { toCsv } from '../../utils/csv.js'
import { fromCents, fromSignedCents, sumToCents, toCents } from '../../utils/money.js'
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

  it('rejects impossible dates instead of crashing', () => {
    for (const bad of ['2026-13-45', '2026-02-30', '2026-00-10', '26-1-1']) {
      expect(saleListSchema.safeParse({ from: bad }).success).toBe(false)
    }
    expect(saleListSchema.safeParse({ from: '2026-12-09', to: '2026-12-31' }).success).toBe(true)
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

describe('customer rules', () => {
  const base = { name: 'Kamau Njoroge' }
  it('removes spaces and dashes from the phone number', () => {
    expect(customerSchema.parse({ ...base, phone: '0712 345-678' }).phone).toBe('0712345678')
    expect(customerSchema.parse({ ...base, phone: '+254 712 345 678' }).phone).toBe('+254712345678')
  })
  it.each([
    ['letters in a phone number', { phone: 'call me' }],
    ['a too-short phone number', { phone: '12345' }],
    ['a bad email', { email: 'nope' }],
    ['a one-letter name', { name: 'K' }],
    ['an attempt to set business_id', { business_id: 2 }],
    ['an attempt to set the status', { status: 'active' }],
  ])('rejects %s', (_, change) => {
    expect(customerSchema.safeParse({ ...base, ...change }).success).toBe(false)
  })
})

describe('stock adjustment rules', () => {
  const base = { itemId: 3, direction: 'out', quantity: 2, reason: 'Damaged in storage' }
  it('accepts a complete adjustment', () => {
    expect(adjustmentSchema.safeParse(base).success).toBe(true)
  })
  it.each([
    ['no reason', { reason: ' ' }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a zero quantity', { quantity: 0 }],
    ['a negative quantity', { quantity: -4 }],
    ['an unknown direction', { direction: 'sideways' }],
    ['an attempt to set the new quantity', { quantityAfter: 999 }],
  ])('rejects %s', (_, change) => {
    expect(adjustmentSchema.safeParse({ ...base, ...change }).success).toBe(false)
  })
})

describe('report periods', () => {
  it('accepts real dates and rejects impossible or unknown ones', () => {
    expect(rangeSchema.safeParse({ from: '2026-12-01', to: '2026-12-31' }).success).toBe(true)
    expect(rangeSchema.safeParse({}).success).toBe(true)
    expect(rangeSchema.safeParse({ from: '2026-02-30' }).success).toBe(false)
    expect(rangeSchema.safeParse({ from: '2026-12-01', business: 2 }).success).toBe(false)
  })
})

describe('profit arithmetic', () => {
  it('keeps the minus sign of a loss and handles big sums', () => {
    expect(fromSignedCents(-6950n)).toBe('-69.50')
    expect(fromSignedCents(-5n)).toBe('-0.05')
    expect(fromSignedCents(1n)).toBe('0.01')
    expect(sumToCents('-69.50')).toBe(-6950n)
    expect(sumToCents('123456789012.30')).toBe(12345678901230n)
    expect(fromCents(toCents('0.10') + toCents('0.20'))).toBe('0.30')
  })
})

describe('CSV export', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['line\nbreak', null]])).toBe(
      '\uFEFFa,b\r\n"x,y","say ""hi"""\r\n"line\nbreak",\r\n',
    )
  })
  it('stops cells from running as spreadsheet formulas', () => {
    const csv = toCsv(['name'], [['=1+1'], ['+SUM(A1)'], ['@cmd'], ['-5.50'], ['-cmd']])
    expect(csv).toContain("\r\n'=1+1\r\n")
    expect(csv).toContain("\r\n'+SUM(A1)\r\n")
    expect(csv).toContain("\r\n'@cmd\r\n")
    expect(csv).toContain('\r\n-5.50\r\n') // a plain negative number stays a number
    expect(csv).toContain("\r\n'-cmd\r\n")
  })
})

describe('AI provider adapter', () => {
  afterEach(() => vi.unstubAllGlobals())
  const prompt = { system: 'rules', user: 'question' }
  const reply = (body, ok = true, status = 200) => vi.fn(async () => ({ ok, status, json: async () => body }))

  it('calls the Anthropic Messages API with the key in a header', async () => {
    const fetch = reply({ content: [{ type: 'text', text: ' Hello ' }] })
    vi.stubGlobal('fetch', fetch)
    const text = await complete({ provider: 'anthropic', apiKey: 'k1', model: 'm1' }, prompt)
    expect(text).toBe('Hello')
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(init.headers['x-api-key']).toBe('k1')
    expect(JSON.parse(init.body)).toMatchObject({ model: 'm1', system: 'rules', messages: [{ role: 'user', content: 'question' }] })
  })

  it('calls an OpenAI-style API at a custom address', async () => {
    const fetch = reply({ choices: [{ message: { content: 'Hi' } }] })
    vi.stubGlobal('fetch', fetch)
    const text = await complete({ provider: 'openai', apiKey: 'k2', model: 'm2', baseUrl: 'https://llm.example.com/v1' }, prompt)
    expect(text).toBe('Hi')
    expect(fetch.mock.calls[0][0]).toBe('https://llm.example.com/v1/chat/completions')
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer k2')
  })

  it.each([
    ['a network error', () => vi.fn(async () => { throw new TypeError('fetch failed') })],
    ['an error status', () => reply({ error: 'secret details' }, false, 500)],
    ['an empty answer', () => reply({ content: [] })],
    ['an unreadable body', () => vi.fn(async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad json') } }))],
  ])('reports %s as unavailable without leaking details', async (_, make) => {
    vi.stubGlobal('fetch', make())
    const error = await complete({ provider: 'anthropic', apiKey: 'k', model: 'm' }, prompt).catch((e) => e)
    expect(error instanceof AiUnavailableError).toBe(true)
    expect(error.message.includes('secret')).toBe(false)
  })
})
