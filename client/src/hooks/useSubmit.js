import { useState } from 'react'

/** Form submission with a busy flag (stops double clicks) and error messages. */
export function useSubmit(action) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  async function submit(event) {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await action()
      setDone(true)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  const fieldError = (name) => error?.details?.find((d) => d.field === name)?.message
  return { submit, busy, error, done, fieldError }
}
