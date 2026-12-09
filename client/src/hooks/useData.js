import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api.js'

/** Loads one API path. Old answers are ignored if the path has since changed. */
export function useData(path) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let current = true
    api(path).then(
      (data) => current && setState({ path, data, error: null }),
      (error) => current && setState({ path, data: null, error: error.message }),
    )
    return () => {
      current = false
    }
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const fresh = state.path === path
  return {
    data: fresh ? state.data : null,
    error: fresh ? state.error : null,
    loading: !fresh,
    reload,
  }
}
