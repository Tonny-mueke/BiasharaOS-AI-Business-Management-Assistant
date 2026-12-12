import { Link, useOutletContext } from 'react-router'
import { Card, PageHeader, Stat, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { REPORT_ROLES, SALES_ROLES, SALES_VIEW_ALL, STOCK_ROLES } from '../../roles.js'
import { formatDate, formatMoney } from '../../utils.js'

// Real totals from the database. Sales are revenue, not profit: the Reports page
// shows gross profit and an operating profit estimate.
function MoneyCards({ business }) {
  const { data: sales } = useData(`/businesses/${business.id}/sales/summary`)
  const { data: expenses } = useData(`/businesses/${business.id}/expenses/summary`)
  if (!sales || !expenses) return null
  const money = (v) => formatMoney(v, business.currency)
  return (
    <div className="mt-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sales today" value={money(sales.today.total)} />
        <Stat label="Sales this week" value={money(sales.week.total)} />
        <Stat label="Sales this month" value={money(sales.month.total)} />
        <Stat label="Expenses this month" value={money(expenses.month.total)} />
      </div>
      <p className="mt-2 text-xs text-slate-500">Sales figures are revenue (money taken), not profit. See Reports for profit estimates.</p>
    </div>
  )
}

export default function Overview() {
  const { business } = useOutletContext()
  const hasItems = business.modules.includes('items')
  const { data: counts } = useData(hasItems ? `/businesses/${business.id}/items/summary` : '/health')

  return (
    <>
      <PageHeader title={business.name} action={<StatusBadge status={business.status} />}>
        {business.categoryLabel}
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Team members" value={business.memberCount} />
        <Stat label="Currency" value={business.currency} />
        <Stat label="Registered" value={formatDate(business.createdAt)} />
      </div>
      {hasItems && counts?.total !== undefined && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Stat label={`Active ${business.itemLabel.toLowerCase()}`} value={counts.active} />
          {business.inventoryEnabled && <Stat label="Low stock" value={counts.lowStock} />}
          <Link to="items" className="flex items-center rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-emerald-800 underline">
            Manage {business.itemLabel.toLowerCase()}
          </Link>
        </div>
      )}
      {SALES_VIEW_ALL.includes(business.role) && <MoneyCards business={business} />}
      <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
        <Card title="Business details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">Phone</dt>
            <dd>{business.phone}</dd>
            <dt className="text-slate-500">Email</dt>
            <dd className="break-all">{business.email ?? 'Not added'}</dd>
            <dt className="text-slate-500">Location</dt>
            <dd>{[business.location, business.county].filter(Boolean).join(', ')}</dd>
          </dl>
        </Card>
        <Card title="Quick links">
          <ul className="grid gap-2 text-sm">
            {[
              ['sales/new', 'Record a sale', SALES_ROLES.includes(business.role) && business.modules.includes('sales')],
              ['customers', 'Customers', SALES_ROLES.includes(business.role) && business.modules.includes('customers')],
              ['inventory', 'Inventory and stock changes', STOCK_ROLES.includes(business.role) && business.modules.includes('inventory')],
              ['reports', 'Reports and charts', REPORT_ROLES.includes(business.role) && business.modules.includes('reports')],
            ]
              .filter(([, , show]) => show)
              .map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="font-semibold text-emerald-800 underline">{label}</Link>
                </li>
              ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
