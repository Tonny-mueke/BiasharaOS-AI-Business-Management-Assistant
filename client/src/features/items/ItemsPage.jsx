import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, Pager, StatusBadge, buttonClass } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatMoney } from '../../utils.js'
import { ITEM_MANAGERS } from './roles.js'

export default function ItemsPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const [actionError, setActionError] = useState(null)
  const base = `/businesses/${business.id}/items`
  const { data, error, reload } = useData(`${base}?${params}`)
  const { data: categories } = useData(`${base}/categories`)
  const canManage = ITEM_MANAGERS.includes(business.role)
  const showStock = data?.items.some((i) => i.tracksStock)

  function filter(changes) {
    setParams(withoutBlanks({ ...Object.fromEntries(params), page: '', ...changes }))
  }

  async function toggle(item) {
    const status = item.status === 'active' ? 'inactive' : 'active'
    if (status === 'inactive' && !window.confirm(`Deactivate ${item.name}? It stays in your records but cannot be sold.`)) return
    setActionError(null)
    try {
      await api(`${base}/${item.id}/status`, { method: 'PATCH', body: { status } })
      reload()
    } catch (failure) {
      setActionError(failure.message)
    }
  }

  return (
    <>
      <PageHeader
        title={business.itemLabel}
        action={canManage && <Link to="new" className={buttonClass()}>Add item</Link>}
      >
        Search, filter and manage what you sell.
      </PageHeader>
      <form
        className="mb-4 grid items-end gap-3 md:grid-cols-[1fr_auto_auto_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          filter({ search: search.trim() })
        }}
      >
        <Field label="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />
        <Field label="Type" as="select" value={params.get('type') ?? ''} onChange={(e) => filter({ type: e.target.value })}>
          <option value="">All</option>
          <option value="product">Products</option>
          <option value="service">Services</option>
        </Field>
        <Field label="Status" as="select" value={params.get('status') ?? ''} onChange={(e) => filter({ status: e.target.value })}>
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Field>
        <Field label="Category" as="select" value={params.get('categoryId') ?? ''} onChange={(e) => filter({ categoryId: e.target.value })}>
          <option value="">All</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Field>
        <Button type="submit">Search</Button>
      </form>
      {business.inventoryEnabled && (
        <label className="mb-4 flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-emerald-700" checked={params.get('lowStock') === 'true'} onChange={(e) => filter({ lowStock: e.target.checked ? 'true' : '' })} />
          Show low stock only
        </label>
      )}
      <Alert>{error ?? actionError}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">
              {params.size > 0 ? 'Nothing matches your search.' : `You have not added any ${business.itemLabel.toLowerCase()} yet.`}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Name', 'Type', 'Category', 'Price', canManage && 'Cost', showStock && 'Stock', 'Status', ''].filter(Boolean).map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold">{item.name}</p>
                        {item.sku && <p className="text-xs text-slate-500">{item.sku}</p>}
                      </td>
                      <td className="pr-4 capitalize">{item.type}</td>
                      <td className="pr-4">{item.categoryName ?? '–'}</td>
                      <td className="pr-4">{formatMoney(item.sellingPrice, business.currency)}</td>
                      {canManage && <td className="pr-4">{formatMoney(item.purchaseCost, business.currency)}</td>}
                      {showStock && (
                        <td className="pr-4">
                          {item.tracksStock ? item.quantity : '–'}
                          {item.lowStock && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Low</span>}
                        </td>
                      )}
                      <td className="pr-4"><StatusBadge status={item.status} /></td>
                      <td className="space-x-2 text-right">
                        {canManage && (
                          <>
                            <Link to={String(item.id)} className={buttonClass('secondary')}>Edit</Link>
                            <Button variant="secondary" onClick={() => toggle(item)}>
                              {item.status === 'active' ? 'Deactivate' : 'Activate'}
                            </Button>
                          </>
                        )}
                      </td>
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
