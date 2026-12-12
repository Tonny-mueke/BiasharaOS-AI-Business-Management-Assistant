import { BarChart3, Boxes, LayoutDashboard, Package, Receipt, Settings, ShoppingCart, Sparkles, User, Users } from 'lucide-react'
import { Link, Outlet, useNavigate, useParams } from 'react-router'
import { Alert, Loading } from '../components/ui.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useData } from '../hooks/useData.js'
import { EXPENSE_ROLES, REPORT_ROLES, SALES_ROLES, STOCK_ROLES } from '../roles.js'
import Shell from './Shell.jsx'

export default function BusinessLayout() {
  const { businessId } = useParams()
  const { businesses } = useAuth()
  const navigate = useNavigate()
  const { data: business, error, reload } = useData(`/businesses/${encodeURIComponent(businessId)}`)

  const base = `/app/${businessId}`
  const links = [
    { to: base, label: 'Overview', icon: LayoutDashboard },
    ...(business?.modules.includes('items')
      ? [{ to: `${base}/items`, label: business.itemLabel, icon: Package, end: false }]
      : []),
    ...(business?.modules.includes('sales') && SALES_ROLES.includes(business.role)
      ? [{ to: `${base}/sales`, label: 'Sales', icon: ShoppingCart, end: false }]
      : []),
    ...(business?.modules.includes('inventory') && STOCK_ROLES.includes(business.role)
      ? [{ to: `${base}/inventory`, label: 'Inventory', icon: Boxes, end: false }]
      : []),
    ...(business?.modules.includes('customers') && SALES_ROLES.includes(business.role)
      ? [{ to: `${base}/customers`, label: 'Customers', icon: Users, end: false }]
      : []),
    ...(business?.modules.includes('expenses') && EXPENSE_ROLES.includes(business.role)
      ? [{ to: `${base}/expenses`, label: 'Expenses', icon: Receipt, end: false }]
      : []),
    ...(business?.modules.includes('reports') && REPORT_ROLES.includes(business.role)
      ? [
          { to: `${base}/reports`, label: 'Reports', icon: BarChart3, end: false },
          { to: `${base}/assistant`, label: 'AI assistant', icon: Sparkles, end: false },
        ]
      : []),
    ...(business?.role === 'owner'
      ? [{ to: `${base}/settings`, label: 'Business settings', icon: Settings }]
      : []),
    { to: `${base}/profile`, label: 'Profile', icon: User },
  ]

  const top = (
    <div className="mb-4 px-1">
      {businesses.length > 0 && (
        <select
          aria-label="Choose business"
          value={businessId}
          onChange={(e) => navigate(`/app/${e.target.value}`)}
          className="w-full rounded-lg bg-white px-2 py-2 text-sm text-slate-900"
        >
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      )}
      <Link to="/onboarding" className="mt-2 block px-2 text-sm text-white/80 underline">
        Add another business
      </Link>
    </div>
  )

  return (
    <Shell theme="business" links={links} top={top}>
      {error ? (
        <Alert>{error}</Alert>
      ) : business ? (
        <Outlet context={{ business, reload }} />
      ) : (
        <Loading />
      )}
    </Shell>
  )
}
