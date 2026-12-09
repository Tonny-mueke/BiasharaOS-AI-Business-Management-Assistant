import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, Pager, StatusBadge, buttonClass } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { withoutBlanks } from '../../services/api.js'
import { formatDate } from '../../utils.js'

export default function Businesses() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const { data, error } = useData(`/admin/businesses?${params}`)
  const { data: categories } = useData('/admin/categories')

  function filter(changes) {
    const next = { ...Object.fromEntries(params), page: '', ...changes }
    setParams(withoutBlanks(next))
  }

  return (
    <>
      <PageHeader title="Businesses" action={<Link to="/admin/businesses/new" className={buttonClass()}>Add business</Link>} />
      <form
        className="mb-4 grid items-end gap-3 md:grid-cols-[1fr_auto_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          filter({ search: search.trim() })
        }}
      >
        <Field label="Search name or location" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />
        <Field label="Status" as="select" value={params.get('status') ?? ''} onChange={(e) => filter({ status: e.target.value })}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="inactive">Inactive</option>
        </Field>
        <Field label="Category" as="select" value={params.get('category') ?? ''} onChange={(e) => filter({ category: e.target.value })}>
          <option value="">All</option>
          {categories?.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </Field>
        <Button type="submit">Search</Button>
      </form>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">No businesses match.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Business', 'Category', 'Location', 'Status', 'Registered'].map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 pr-4">
                        <Link to={`/admin/businesses/${b.id}`} className="font-semibold text-indigo-700 underline">{b.name}</Link>
                      </td>
                      <td className="pr-4">{b.categoryLabel}</td>
                      <td className="pr-4">{[b.location, b.county].filter(Boolean).join(', ')}</td>
                      <td className="pr-4"><StatusBadge status={b.status} /></td>
                      <td>{formatDate(b.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager {...data} onChange={(page) => filter({ page: String(page) })} />
        </Card>
      )}
    </>
  )
}
