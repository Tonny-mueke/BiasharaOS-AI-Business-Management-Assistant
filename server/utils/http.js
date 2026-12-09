export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function ok(res, data, status = 200) {
  res.status(status).json({ success: true, data })
}

/** Validates input with a Zod schema and returns the cleaned value. */
export function parse(schema, input) {
  const result = schema.safeParse(input ?? {})
  if (result.success) return result.data
  throw new HttpError(
    400,
    'Please check the information you entered.',
    result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
  )
}
