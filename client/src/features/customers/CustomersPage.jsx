import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, Pager, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { SALES_VIEW_ALL } from '../../roles.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatDate, formatMoney } from '../../utils.js'

export function CustomerFields({ values, onChange, fieldError }) {
  const set = (name) => (e) => onChange({ ...values, [name]: e.target.value })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" value={values.name} onChange={set('name')} error={fieldError('name')} maxLength={120} required />
      <Field label="Phone (optional)" inputMode="tel" value={values.phone} onChange={set('phone')} error={fieldError('phone')} hint="For example 0712 345 678" />
      <Field label="Email (optional)" type="email" value={values.email} onChange={set('email')} error={fieldError('email')} maxLength={190} />
      <Field label="Notes (optional)" value={values.notes} onChange={set('notes')} error={fieldError('notes')} maxLength={500} />
    </div>
  )
}

export const emptyCustomer = { name: '', phone: '', email: '', notes: '' }

function AddCustomer({ base, onAdded }) {
  const [values, setValues] = useState(emptyCustomer)
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    await api(base, { method: 'POST', body: withoutBlanks({ ...values, name: values.name.trim() }) })
    setValues(emptyCustomer)
    onAdded()
  })
  return (
    <Card title="Add a customer" className="mb-4">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error && !error.details?.length ? error.message : null}</Alert>
        <CustomerFields values={values} onChange={setValues} fieldError={fieldError} />
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</Button>
      </form>
    </Card>
  )
}

export default function CustomersPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const [adding, setAdding] = useState(false)
  const base = `/businesses/${business.id}/customers`
  const { data, error, reload } = useData(`${base}?${params}`)
  const manager = SALES_VIEW_ALL.includes(business.role)

  const filter = (changes) => setParams(withoutBlanks({ ...Object.fromEntries(params), page: '', ...changes }))

  return (
    <>
      <PageHeader title="Customers" action={<Button onClick={() => setAdding((v) => !v)}>{adding ? 'Close' : 'Add customer'}</Button>}>
        Keep a simple list of the people you sell to.
      </PageHeader>
      {adding && <AddCustomer base={base} onAdded={() => (reload(), setAdding(false))} />}
      <form
        className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          filter({ search: search.trim() })
        }}
      >
        <Field label="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />
        <Field label="Status" as="select" value={params.get('status') ?? ''} onChange={(e) => filter({ status: e.target.value })}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Field>
        <Button type="submit">Search</Button>
      </form>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">{params.size > 0 ? 'No customers match.' : 'No customers yet. Add the first one.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Name', 'Phone', manager && 'Purchases', manager && 'Total spent', manager && 'Last purchase', 'Status'].filter(Boolean).map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-4 font-semibold">
                        {manager ? <Link to={String(c.id)} className="text-emerald-800 underline">{c.name}</Link> : c.name}
                      </td>
                      <td className="pr-4">{c.phone ?? '–'}</td>
                      {manager && <td className="pr-4">{c.saleCount}</td>}
                      {manager && <td className="pr-4">{formatMoney(c.totalSpent, business.currency)}</td>}
                      {manager && <td className="pr-4">{c.lastPurchase ? formatDate(c.lastPurchase) : '–'}</td>}
                      <td className="pr-4"><StatusBadge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager {...data} onChange={(page) => filter({ page: String(page) })} />
        </Card>
      )}
      <p className="mt-3 text-xs text-slate-500">Customer details are personal data. Only collect what you need and keep it private.</p>
    </>
  )
}
