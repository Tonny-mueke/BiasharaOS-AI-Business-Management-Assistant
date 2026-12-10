// Money is calculated in whole cents using BigInt, so there is no floating point error.
export const MAX_CENTS = 999_999_999_999n // the largest DECIMAL(12,2) value

export function toCents(text) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(text))
  if (!match) throw new Error(`Not a valid amount: ${text}`)
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))
}

export function fromCents(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`
}
