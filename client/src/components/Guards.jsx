import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth.js'
import { Alert, Loading } from './ui.jsx'

// These only decide what to show. The server enforces access on every request.
export function RequireUser({ loginPath = '/login' }) {
  const { user, loading, error } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (error) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Alert>{error}</Alert>
      </div>
    )
  }
  if (!user) return <Navigate to={loginPath} replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function RequireAdmin() {
  const { user } = useAuth()
  return user.isPlatformAdmin ? <Outlet /> : <Navigate to="/app" replace />
}
