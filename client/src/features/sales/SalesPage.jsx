import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Alert, Card, Field, Loading, PageHeader, Pager, buttonClass } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { SALES_VIEW_ALL } from '../../roles.js'
import { withoutBlanks } from '../../services/api.js'
import { formatDate, formatMoney } from '../../utils.js'
import { PAYMENT_LABELS } from '../expenses/categories.js'

export default function SalesPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const { data, error } = useData(`/businesses/${business.id}/sales?${params}`)
  const filter = (changes) => setParams(withoutBlanks({ ...Object.fromEntries(params), page: '', ...changes }))
  const all = SALES_VIEW_ALL.includes(business.role)

  return (
    <>
      <PageHeader title="Sales" action={<Link to="new" className={buttonClass()}>New sale</Link>}>
        {all ? 'Every sale in this business.' : 'The sales you recorded.'}
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label="From" type="date" value={params.get('from') ?? ''} onChange={(e) => filter({ from: e.target.value })} />
        <Field label="To" type="date" value={params.get('to') ?? ''} onChange={(e) => filter({ to: e.target.value })} />
        <Field label="Payment" as="select" value={params.get('paymentMethod') ?? ''} onChange={(e) => filter({ paymentMethod: e.target.value })}>
          <option value="">All</option>
          {['cash', 'mpesa', 'card', 'other'].map((m) => (
            <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>
          ))}
        </Field>
      </div>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">{params.size > 0 ? 'No sales match.' : 'No sales yet. Record your first sale.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="text-slate-500">
                  <tr>
                    {['Reference', 'Date', 'Customer', 'Items', 'Payment', 'Total', all && 'Recorded by'].filter(Boolean).map((h) => (
                      <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <Link to={String(s.id)} className="font-semibold text-emerald-800 underline">{s.reference}</Link>
                      </td>
                      <td className="pr-4">{formatDate(s.saleDate, true)}</td>
                      <td className="pr-4">{s.customerName ?? 'Walk-in'}</td>
                      <td className="pr-4">{s.itemCount}</td>
                      <td className="pr-4">{PAYMENT_LABELS[s.paymentMethod]}</td>
                      <td className="pr-4 font-medium">{formatMoney(s.total, business.currency)}</td>
                      {all && <td>{s.recordedBy}</td>}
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
