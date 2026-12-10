import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, Pager, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatDate, formatMoney } from '../../utils.js'
import { EXPENSE_CATEGORIES, PAYMENT_LABELS } from './categories.js'

const today = () => new Date().toLocaleDateString('en-CA')
const BLANK = { description: '', category: '', amount: '', expenseDate: today(), paymentMethod: '', notes: '' }

function ExpenseForm({ base, expense, onDone, onCancel }) {
  const [form, setForm] = useState(
    expense
      ? { description: expense.description, category: expense.category, amount: expense.amount, expenseDate: expense.expenseDate, paymentMethod: expense.paymentMethod ?? '', notes: expense.notes ?? '' }
      : BLANK,
  )
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    await api(expense ? `${base}/${expense.id}` : base, { method: expense ? 'PUT' : 'POST', body: withoutBlanks(form) })
    onDone()
  })
  return (
    <Card title={expense ? 'Edit expense' : 'Add expense'} className="mb-6 max-w-xl">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error?.message}</Alert>
        <Field label="Description" value={form.description} onChange={set('description')} error={fieldError('description')} maxLength={200} />
        <Field label="Category" as="select" value={form.category} onChange={set('category')} error={fieldError('category')}>
          <option value="">Choose a category</option>
          {Object.entries(EXPENSE_CATEGORIES).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </Field>
        <p className="-mt-2 text-sm text-slate-500">Do not record stock you buy for resale here. Its cost is counted through your item costs.</p>
        <Field label="Amount (KES)" inputMode="decimal" value={form.amount} onChange={set('amount')} error={fieldError('amount')} />
        <Field label="Date" type="date" value={form.expenseDate} onChange={set('expenseDate')} error={fieldError('expenseDate')} />
        <Field label="Paid by (optional)" as="select" value={form.paymentMethod} onChange={set('paymentMethod')}>
          <option value="">Not specified</option>
          {Object.entries(PAYMENT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </Field>
        <Field label="Notes (optional)" as="textarea" rows={2} value={form.notes} onChange={set('notes')} error={fieldError('notes')} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}

export default function ExpensesPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(null) // null = closed, 'new' = adding, else the expense
  const [actionError, setActionError] = useState(null)
  const base = `/businesses/${business.id}/expenses`
  const { data, error, reload } = useData(`${base}?${params}`)
  const filter = (changes) => setParams(withoutBlanks({ ...Object.fromEntries(params), page: '', ...changes }))
  const money = (v) => formatMoney(v, business.currency)

  async function reverse(expense) {
    const reason = window.prompt(`Why are you reversing "${expense.description}"? (required)`)
    if (!reason?.trim()) return
    setActionError(null)
    try {
      await api(`${base}/${expense.id}/reverse`, { method: 'POST', body: { reason: reason.trim() } })
      reload()
    } catch (failure) {
      setActionError(failure.message)
    }
  }

  return (
    <>
      <PageHeader title="Expenses" action={<Button onClick={() => setEditing('new')}>Add expense</Button>}>
        Running costs of the business. Reversed expenses stay on record but are not counted.
      </PageHeader>
      {editing && (
        <ExpenseForm
          key={editing === 'new' ? 'new' : editing.id}
          base={base}
          expense={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Field label="From" type="date" value={params.get('from') ?? ''} onChange={(e) => filter({ from: e.target.value })} />
        <Field label="To" type="date" value={params.get('to') ?? ''} onChange={(e) => filter({ to: e.target.value })} />
        <Field label="Category" as="select" value={params.get('category') ?? ''} onChange={(e) => filter({ category: e.target.value })}>
          <option value="">All</option>
          {Object.entries(EXPENSE_CATEGORIES).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </Field>
        <Field label="Status" as="select" value={params.get('status') ?? ''} onChange={(e) => filter({ status: e.target.value })}>
          <option value="">All</option>
          <option value="recorded">Recorded</option>
          <option value="reversed">Reversed</option>
        </Field>
      </div>
      <Alert>{error ?? actionError}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          <p className="mb-3 text-sm text-slate-600">Recorded total for these filters: <strong>{money(data.recordedTotal)}</strong></p>
          {data.items.length === 0 ? (
            <p className="text-slate-500">{params.size > 0 ? 'No expenses match.' : 'No expenses recorded yet.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Date', 'Description', 'Category', 'Amount', 'Status', ''].map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((e) => (
                    <tr key={e.id} className={e.status === 'reversed' ? 'text-slate-400' : ''}>
                      <td className="py-3 pr-4">{formatDate(`${e.expenseDate}T00:00:00`)}</td>
                      <td className="pr-4">
                        <p className={e.status === 'reversed' ? 'line-through' : 'font-semibold'}>{e.description}</p>
                        {e.reversalReason && <p className="text-xs">Reversed: {e.reversalReason}</p>}
                      </td>
                      <td className="pr-4">{EXPENSE_CATEGORIES[e.category] ?? e.category}</td>
                      <td className="pr-4">{money(e.amount)}</td>
                      <td className="pr-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${e.status === 'recorded' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>{e.status}</span>
                      </td>
                      <td className="space-x-2 text-right">
                        {e.status === 'recorded' && (
                          <>
                            <Button variant="secondary" onClick={() => setEditing(e)}>Edit</Button>
                            <Button variant="secondary" onClick={() => reverse(e)}>Reverse</Button>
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
