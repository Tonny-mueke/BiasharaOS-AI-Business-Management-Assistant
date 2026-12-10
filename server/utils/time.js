// Day boundaries in a business's own time zone, as UTC instants for database queries.
function offsetMs(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const v = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]))
  return Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second) - Math.floor(date.getTime() / 1000) * 1000
}

const split = (text) => text.split('-').map(Number)
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)

/** The moment a calendar day ("2026-12-09") starts in the given time zone. */
export function startOfDay(text, timeZone) {
  const [y, m, d] = split(text)
  const local = Date.UTC(y, m - 1, d)
  const guess = local - offsetMs(new Date(local), timeZone)
  return new Date(local - offsetMs(new Date(guess), timeZone))
}

export function nextDate(text) {
  const [y, m, d] = split(text)
  return iso(Date.UTC(y, m - 1, d + 1))
}

export function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** The Monday of the week containing the date. */
export function weekStart(text) {
  const [y, m, d] = split(text)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = Sunday
  return iso(Date.UTC(y, m - 1, d - ((weekday + 6) % 7)))
}

export function monthStart(text) {
  return `${text.slice(0, 7)}-01`
}
