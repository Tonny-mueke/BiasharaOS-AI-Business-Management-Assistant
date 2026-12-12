import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { Alert, Button, Card, Field, PageHeader } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { SALES_VIEW_ALL } from '../../roles.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatMoney } from '../../utils.js'
import { PAYMENT_LABELS } from '../expenses/categories.js'

const METHODS = ['cash', 'mpesa', 'card', 'other']
function CustomerPicker({ base, business, customer, onChange }) {
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), 300)
    return () => clearTimeout(timer)
  }, [term])
  const { data } = useData(`${base}/customers?${new URLSearchParams(withoutBlanks({ status: 'active', search }))}`)
  const options = data?.items ?? []
  const shown = customer && !options.some((c) => c.id === customer.id) ? [customer, ...options] : options
  return (
    <div className="space-y-2">
      <Field label="Customer (optional)" placeholder="Search by name or phone" value={term} onChange={(e) => setTerm(e.target.value)} maxLength={100} />
      <select
        aria-label="Choose customer"
        value={customer?.id ?? ''}
        onChange={(e) => onChange(shown.find((c) => String(c.id) === e.target.value) ?? null)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base"
      >
        <option value="">Walk-in customer (no record)</option>
        {shown.map((c) => (
          <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>
        ))}
      </select>
      <p className="text-xs text-slate-500">
        New customer? <Link to={`/app/${business.id}/customers`} className="underline">Add them first</Link>.
      </p>
    </div>
  )
}

const cents = (value) => Math.round(Number(value || 0) * 100) // display only

export default function NewSale() {
  const { business } = useOutletContext()
  const navigate = useNavigate()
  const base = `/businesses/${business.id}`
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
  const [customer, setCustomer] = useState(null)
  const [discount, setDiscount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [paymentReference, setPaymentReference] = useState('')
  const attempt = useRef({ signature: '', key: '' })

  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), 300)
    return () => clearTimeout(timer)
  }, [term])
  const { data, error: loadError } = useData(`${base}/items?${new URLSearchParams(withoutBlanks({ status: 'active', search }))}`)

  const limit = (item) => (item.tracksStock ? item.quantity : 10000)
  const inCart = (item) => cart.find((l) => l.item.id === item.id)?.quantity ?? 0
  function add(item) {
    setCart((lines) =>
      lines.some((l) => l.item.id === item.id)
        ? lines.map((l) => (l.item.id === item.id ? { ...l, quantity: Math.min(l.quantity + 1, limit(item)) } : l))
        : [...lines, { item, quantity: 1 }],
    )
  }
  const setQuantity = (id, value) =>
    setCart((lines) => lines.map((l) => (l.item.id === id ? { ...l, quantity: Math.max(1, Math.floor(Number(value)) || 1) } : l)))
  const remove = (id) => setCart((lines) => lines.filter((l) => l.item.id !== id))

  const subtotal = cart.reduce((sum, l) => sum + cents(l.item.sellingPrice) * l.quantity, 0)
  const afterDiscount = subtotal - cents(discount)
  const money = (c) => formatMoney(c / 100, business.currency)

  const { submit, busy, error, fieldError } = useSubmit(async () => {
    if (cart.length === 0) throw new Error('Add at least one item to the sale.')
    const payload = {
      items: cart.map((l) => ({ itemId: l.item.id, quantity: l.quantity })),
      ...withoutBlanks({ customerId: customer?.id, discount, paymentMethod, paymentReference: paymentReference.trim() }),
    }
    // The same key is reused if you retry an identical sale, so it cannot be saved twice.
    const signature = JSON.stringify(payload)
    if (attempt.current.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() }
    const sale = await api(`${base}/sales`, { method: 'POST', body: { ...payload, idempotencyKey: attempt.current.key } })
    navigate(`/app/${business.id}/sales/${sale.id}`)
  })

  return (
    <>
      <PageHeader title="New sale">Find items, set quantities, then complete the sale.</PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Items">
          <Field label="Search name or SKU" value={term} onChange={(e) => setTerm(e.target.value)} maxLength={100} />
          <Alert>{loadError}</Alert>
          <ul className="mt-3 divide-y divide-slate-100">
            {data?.items.length === 0 && <li className="py-3 text-sm text-slate-500">No active items match.</li>}
            {data?.items.map((item) => {
              const soldOut = item.tracksStock && item.quantity - inCart(item) <= 0
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-slate-500">
                      {formatMoney(item.sellingPrice, business.currency)}
                      {item.tracksStock && ` · ${item.quantity} in stock`}
                    </p>
                  </div>
                  <Button variant="secondary" disabled={soldOut} onClick={() => add(item)}>
                    {soldOut ? 'Out of stock' : 'Add'}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card title="This sale">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Alert>{error?.message}</Alert>
            {cart.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing added yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((l) => (
                  <li key={l.item.id} className="flex items-center gap-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{l.item.name}</p>
                      <p className="text-slate-500">{formatMoney(l.item.sellingPrice, business.currency)} each</p>
                    </div>
                    <input
                      aria-label={`Quantity of ${l.item.name}`}
                      type="number"
                      min="1"
                      max={limit(l.item)}
                      value={l.quantity}
                      onChange={(e) => setQuantity(l.item.id, e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-2"
                    />
                    <span className="w-24 text-right">{money(cents(l.item.sellingPrice) * l.quantity)}</span>
                    <button type="button" className="text-red-700 underline" onClick={() => remove(l.item.id)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <CustomerPicker base={base} business={business} customer={customer} onChange={setCustomer} />
            {SALES_VIEW_ALL.includes(business.role) && (
              <Field label={`Discount (${business.currency}, optional)`} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} error={fieldError('discount')} />
            )}
            <Field label="Payment method" as="select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} error={fieldError('paymentMethod')}>
              {METHODS.map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>
              ))}
            </Field>
            {paymentMethod !== 'cash' && (
              <Field
                label="Payment reference (optional)"
                hint={paymentMethod === 'mpesa' ? 'The M-Pesa code is only recorded. BiasharaOS does not check it with M-Pesa.' : undefined}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                maxLength={60}
              />
            )}
            <dl className="space-y-1 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt><dd>{money(Math.max(afterDiscount, 0))}</dd>
              </div>
              <p className="text-xs text-slate-500">The server recalculates the final total from current prices.</p>
            </dl>
            <Button type="submit" className="w-full" disabled={busy || cart.length === 0}>
              {busy ? 'Saving…' : 'Complete sale'}
            </Button>
          </form>
        </Card>
      </div>
    </>
  )
}
