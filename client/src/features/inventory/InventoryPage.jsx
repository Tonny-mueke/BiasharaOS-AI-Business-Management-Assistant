import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, Pager, Stat } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatDate, formatMoney } from '../../utils.js'
import { STOCK_ROLES } from '../../roles.js'

const MOVEMENT_LABELS = {
  opening: 'Opening balance',
  sale: 'Sale',
  adjustment_in: 'Stock added',
  adjustment_out: 'Stock reduced',
}
const REASONS = ['Delivery from supplier', 'Stock count correction', 'Damaged', 'Expired', 'Lost or stolen', 'Returned by customer']

function AdjustForm({ item, base, onDone, onCancel }) {
  const [direction, setDirection] = useState('in')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    await api(`${base}/adjustments`, {
      method: 'POST',
      body: { itemId: item.id, direction, quantity: Number(quantity), reason: reason.trim() },
    })
    onDone()
  })
  return (
    <Card title={`Change stock: ${item.name}`} className="mb-4">
      <p className="mb-3 text-sm text-slate-600">Currently {item.quantity} in stock. Every change is saved with your reason.</p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error && !error.details?.length ? error.message : null}</Alert>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="What happened?" as="select" value={direction} onChange={(e) => setDirection(e.target.value)} error={fieldError('direction')}>
            <option value="in">Add stock</option>
            <option value="out">Reduce stock</option>
          </Field>
          <Field label="Quantity" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} error={fieldError('quantity')} />
          <Field label="Reason" list="stock-reasons" value={reason} onChange={(e) => setReason(e.target.value)} error={fieldError('reason')} maxLength={200} />
          <datalist id="stock-reasons">{REASONS.map((r) => <option key={r} value={r} />)}</datalist>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save change'}</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}

function StockTab({ business, base, canChange, onChanged }) {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const query = new URLSearchParams(withoutBlanks({ type: 'product', status: 'active', search: params.get('search'), lowStock: params.get('lowStock'), page: params.get('page') }))
  const items = `/businesses/${business.id}/items`
  const { data, error, reload } = useData(`${items}?${query}`)
  const filter = (changes) => setParams(withoutBlanks({ tab: 'stock', ...Object.fromEntries(params), page: '', ...changes }))

  return (
    <>
      {selected && (
        <AdjustForm
          item={selected}
          base={base}
          onCancel={() => setSelected(null)}
          onDone={() => {
            setSelected(null)
            reload()
            onChanged()
          }}
        />
      )}
      <form
        className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          filter({ search: search.trim() })
        }}
      >
        <Field label="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />
        <Button type="submit">Search</Button>
      </form>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-emerald-700" checked={params.get('lowStock') === 'true'} onChange={(e) => filter({ lowStock: e.target.checked ? 'true' : '' })} />
        Show low stock only
      </label>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">No products match.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Product', 'In stock', 'Reorder at', 'Value at cost', ''].map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4 font-semibold">{item.name}{item.sku && <span className="ml-2 text-xs font-normal text-slate-500">{item.sku}</span>}</td>
                      <td className="pr-4">
                        {item.quantity}
                        {item.quantity === 0 ? (
                          <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Out</span>
                        ) : item.lowStock ? (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Low</span>
                        ) : null}
                      </td>
                      <td className="pr-4">{item.reorderLevel}</td>
                      <td className="pr-4">{item.purchaseCost == null ? 'No cost set' : formatMoney((Number(item.purchaseCost) * item.quantity).toFixed(2), business.currency)}</td>
                      <td className="text-right">
                        {canChange && <Button variant="secondary" onClick={() => setSelected(item)}>Change stock</Button>}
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

function HistoryTab({ base }) {
  const [page, setPage] = useState(1)
  const [type, setType] = useState('')
  const { data, error } = useData(`${base}/movements?${new URLSearchParams(withoutBlanks({ type, page }))}`)
  return (
    <>
      <div className="mb-4 max-w-xs">
        <Field label="Show" as="select" value={type} onChange={(e) => (setType(e.target.value), setPage(1))}>
          <option value="">Everything</option>
          {Object.entries(MOVEMENT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
      </div>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">No stock changes yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>{['When', 'Product', 'What', 'Change', 'Now', 'Reason', 'By'].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-4">{formatDate(m.createdAt, true)}</td>
                      <td className="pr-4 font-medium">{m.itemName}</td>
                      <td className="pr-4">{MOVEMENT_LABELS[m.type]}</td>
                      <td className={`pr-4 font-semibold ${m.quantityChange < 0 ? 'text-red-700' : 'text-emerald-800'}`}>{m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}</td>
                      <td className="pr-4">{m.quantityAfter}</td>
                      <td className="pr-4">{m.reason ?? '–'}</td>
                      <td>{m.createdBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager {...data} onChange={setPage} />
        </Card>
      )}
    </>
  )
}

export default function InventoryPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const base = `/businesses/${business.id}/inventory`
  const { data: summary, error, reload } = useData(`${base}/summary`)
  const tab = params.get('tab') === 'history' ? 'history' : 'stock'
  const money = (v) => formatMoney(v, business.currency)

  if (!STOCK_ROLES.includes(business.role)) return <Alert>Your role cannot open inventory.</Alert>
  return (
    <>
      <PageHeader title="Inventory">What you have in stock, and every change to it.</PageHeader>
      <Alert>{error}</Alert>
      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Products tracked" value={summary.trackedProducts} />
            <Stat label="Low stock" value={summary.lowStock} />
            <Stat label="Out of stock" value={summary.outOfStock} />
            <Stat label="Stock value at cost" value={money(summary.valueAtCost)} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Stock value is quantity × purchase cost. Selling value would be {money(summary.valueAtSellingPrice)}.
            {summary.withoutCost > 0 && ` ${summary.withoutCost} product(s) have no cost set and count as 0.`}
          </p>
        </>
      )}
      <div role="tablist" className="my-4 flex gap-2">
        {[['stock', 'Stock'], ['history', 'History']].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams({ tab: key })}
            className={`min-h-10 rounded-lg px-4 text-sm font-semibold ${tab === key ? 'bg-emerald-700 text-white' : 'border border-slate-300 bg-white'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'stock' ? <StockTab business={business} base={base} canChange onChanged={reload} /> : <HistoryTab base={base} />}
    </>
  )
}
