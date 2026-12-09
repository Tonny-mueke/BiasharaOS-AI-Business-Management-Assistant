import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api.js'
import { AuthContext } from './auth-context.js'

const SIGNED_OUT = { user: null, businesses: [] }

export default function AuthProvider({ children }) {
  const [session, setSession] = useState({ ...SIGNED_OUT, loading: true, error: null })

  const refresh = useCallback(async () => {
    try {
      const data = await api('/auth/me')
      setSession({ ...data, loading: false, error: null })
      return data
    } catch (error) {
      const message = error.status === 401 ? null : error.message
      setSession({ ...SIGNED_OUT, loading: false, error: message })
      return null
    }
  }, [])

  useEffect(() => {
    // Ask the server who is signed in when the app first opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh])

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' })
    setSession({ ...SIGNED_OUT, loading: false, error: null })
  }, [])

  return <AuthContext value={{ ...session, refresh, logout }}>{children}</AuthContext>
}
