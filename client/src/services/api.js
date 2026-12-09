export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message)
    this.status = status
    this.details = details
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let response
  let payload
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    payload = await response.json()
  } catch {
    throw new ApiError('Cannot reach the server. Check that it is running.', 0)
  }
  if (!response.ok || !payload.success) {
    throw new ApiError(
      payload.error?.message ?? 'The request failed.',
      response.status,
      payload.error?.details,
    )
  }
  return payload.data
}

/** Leaves out empty optional fields so the server treats them as not given. */
export function withoutBlanks(values) {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v != null))
}
