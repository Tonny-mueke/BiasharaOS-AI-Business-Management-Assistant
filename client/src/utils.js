export function formatDate(value, withTime = false) {
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: withTime ? 'short' : undefined,
  }).format(new Date(value))
}

/** For display only. Amounts are calculated and stored exactly on the server. */
export function formatMoney(value, currency = 'KES') {
  if (value == null) return '–'
  return new Intl.NumberFormat('en-KE', { style: 'currency', currency }).format(Number(value))
}
