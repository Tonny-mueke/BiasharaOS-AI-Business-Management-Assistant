import { Activity, Building2, LayoutDashboard, Settings, Tags } from 'lucide-react'
import { Outlet } from 'react-router'
import Shell from './Shell.jsx'

const links = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/businesses', label: 'Businesses', icon: Building2 },
  { to: '/admin/categories', label: 'Business categories', icon: Tags },
  { to: '/admin/activity', label: 'Platform activity', icon: Activity },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout() {
  return (
    <Shell theme="admin" links={links}>
      <Outlet />
    </Shell>
  )
}
