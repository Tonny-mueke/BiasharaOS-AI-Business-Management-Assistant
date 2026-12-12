// Builds a CSV file that opens correctly in Excel and cannot run formulas.
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/

function cell(value) {
  if (value == null) return ''
  let text = value instanceof Date ? value.toISOString() : String(value)
  // A cell that starts with = + - @ can run as a formula in Excel. A leading ' makes it plain text.
  if (/^[=+\-@\t\r]/.test(text) && !PLAIN_NUMBER.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(','))
  return `﻿${lines.join('\r\n')}\r\n` // the BOM makes Excel read UTF-8 names correctly
}
