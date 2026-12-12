import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { Alert, Button, Card, Loading, PageHeader, Pager, Stat, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { SALES_VIEW_ALL } from '../../roles.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatDate, formatMoney } from '../../utils.js'
import { PAYMENT_LABELS } from '../expenses/categories.js'
import { CustomerFields } from './CustomersPage.jsx'

function Detail({ business }) {
  const { customerId } = useParams()
  const [page, setPage] = useState(1)
  const base = `/businesses/${business.id}/customers/${encodeURIComponent(customerId)}`
  const { data: customer, error, reload } = useData(base)
  const { data: history } = useData(`${base}/sales?page=${page}`)
  const [values, setValues] = useState(null)
  const [actionError, setActionError] = useState(null)

  useEffect(() => {
    if (customer) setValues({ name: customer.name, phone: customer.phone ?? '', email: customer.email ?? '', notes: customer.notes ?? '' })
  }, [customer])

  const { submit, busy, error: saveError, done, fieldError } = useSubmit(async () => {
    await api(base, { method: 'PUT', body: withoutBlanks({ ...values, name: values.name.trim() }) })
    reload()
  })

  async function toggle() {
    const status = customer.status === 'active' ? 'inactive' : 'active'
    setActionError(null)
    try {
      await api(`${base}/status`, { method: 'PATCH', body: { status } })
      reload()
    } catch (failure) {
      setActionError(failure.message)
    }
  }

  if (error) return <Alert>{error}</Alert>
  if (!customer || !values) return <Loading />
  const money = (v) => formatMoney(v, business.currency)

  return (
    <>
      <PageHeader title={customer.name} action={<StatusBadge status={customer.status} />}>
        Customer since {formatDate(customer.createdAt)}
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total spent" value={money(customer.totalSpent)} />
        <Stat label="Purchases" value={customer.saleCount} />
        <Stat label="Last purchase" value={customer.lastPurchase ? formatDate(customer.lastPurchase) : '–'} />
      </div>
      <p className="mt-2 text-xs text-slate-500">Totals count completed sales only.</p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Card title="Details">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Alert>{saveError && !saveError.details?.length ? saveError.message : null}</Alert>
            <Alert kind="success">{done && 'Saved.'}</Alert>
            <CustomerFields values={values} onChange={setValues} fieldError={fieldError} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
              <Button variant="secondary" onClick={toggle}>{customer.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
            </div>
            <Alert>{actionError}</Alert>
          </form>
        </Card>
        <Card title="Sales to this customer">
          {!history ? (
            <Loading />
          ) : history.items.length === 0 ? (
            <p className="text-sm text-slate-500">No sales recorded for this customer yet.</p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 text-sm">
                {history.items.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <Link to={`/app/${business.id}/sales/${s.id}`} className="font-semibold text-emerald-800 underline">{s.reference}</Link>
                      <p className="text-slate-500">{formatDate(s.saleDate, true)} · {PAYMENT_LABELS[s.paymentMethod]}</p>
                    </div>
                    <span className="font-medium">{money(s.total)}</span>
                  </li>
                ))}
              </ul>
              <Pager {...history} onChange={setPage} />
            </>
          )}
        </Card>
      </div>
      <Link to=".." relative="path" className="mt-4 inline-block text-sm underline">Back to customers</Link>
    </>
  )
}

export default function CustomerDetailPage() {
  const { business } = useOutletContext()
  if (!SALES_VIEW_ALL.includes(business.role)) return <Alert>Only owners and managers can open customer records.</Alert>
  return <Detail business={business} />
}
