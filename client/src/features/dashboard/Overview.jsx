import { Link, useOutletContext } from 'react-router'
import { Card, PageHeader, Stat, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { formatDate } from '../../utils.js'

const PLANNED = {
  sales: { label: 'Sales', phase: 4 },
  expenses: { label: 'Expenses', phase: 4 },
  inventory: { label: 'Inventory', phase: 5 },
  customers: { label: 'Customers', phase: 5 },
  reports: { label: 'Reports and charts', phase: 6 },
}

export default function Overview() {
  const { business } = useOutletContext()
  const hasItems = business.modules.includes('items')
  const { data: counts } = useData(hasItems ? `/businesses/${business.id}/items/summary` : '/health')
  const planned = Object.entries(PLANNED).filter(([key]) => business.modules.includes(key))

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
        <Card title="Your workspace">
          <p className="mb-3 text-sm text-slate-600">
            Set up for your category. These tools are not built yet, so there are no sales figures
            to show.
          </p>
          <ul className="divide-y divide-slate-100 text-sm">
            {planned.map(([key, { label, phase }]) => (
              <li key={key} className="flex justify-between gap-3 py-2">
                <span>{label ?? business.itemLabel}</span>
                <span className="text-slate-500">Planned, Phase {phase}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
