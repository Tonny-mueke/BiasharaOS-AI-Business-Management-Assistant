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

/** Like toCents, but accepts negative values and larger totals (for sums and profit figures). */
export function sumToCents(text) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(text))
  if (!match) throw new Error(`Not a valid amount: ${text}`)
  const cents = BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'))
  return match[1] ? -cents : cents
}

/** Like fromCents, but keeps the minus sign of a loss. */
export function fromSignedCents(cents) {
  return cents < 0n ? `-${fromCents(-cents)}` : fromCents(cents)
}
