import { LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../hooks/useAuth.js'

const THEMES = {
  business: { bar: 'bg-emerald-900', active: 'bg-emerald-700', title: 'BiasharaOS' },
  admin: { bar: 'bg-slate-900', active: 'bg-indigo-600', title: 'BiasharaOS Admin' },
}

/** Sidebar on large screens, slide-down menu on phones. */
export default function Shell({ theme, links, top, children }) {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const style = THEMES[theme]

  async function signOut() {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className={`${style.bar} text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0`}>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-lg font-bold">{style.title}</span>
          <button
            type="button"
            className="rounded p-2 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        <div className={`${open ? 'block' : 'hidden'} px-3 pb-4 lg:block`}>
          {top}
          <nav className="space-y-1">
            {links.map(({ to, label, icon: Icon, end = true }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? style.active : 'hover:bg-white/10'}`
                }
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-6 border-t border-white/20 pt-4">
            <p className="truncate px-3 text-sm text-white/70">{user.fullName}</p>
            <button
              type="button"
              onClick={signOut}
              className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/10"
            >
              <LogOut size={18} aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  )
}
