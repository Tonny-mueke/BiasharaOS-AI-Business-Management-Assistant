import { Link, Outlet } from 'react-router'
import { buttonClass } from '../components/ui.jsx'
import { useAuth } from '../hooks/useAuth.js'

export default function PublicLayout() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="text-lg font-bold text-emerald-800">
            BiasharaOS
          </Link>
          <nav className="flex items-center gap-2">
            {user ? (
              <Link to="/app" className={buttonClass()}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className={buttonClass('secondary')}>
                  Log in
                </Link>
                <Link to="/register" className={buttonClass()}>
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
        BiasharaOS · <Link to="/terms" className="underline">Terms</Link> ·{' '}
        <Link to="/admin/login" className="underline">Platform administrator</Link>
      </footer>
    </div>
  )
}
