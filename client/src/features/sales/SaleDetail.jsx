import { Link, useOutletContext, useParams } from 'react-router'
import { Alert, Button, Card, Loading, PageHeader } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { formatDate, formatMoney } from '../../utils.js'
import { PAYMENT_LABELS } from '../expenses/categories.js'

export default function SaleDetail() {
  const { business } = useOutletContext()
  const { saleId } = useParams()
  const { data: sale, error } = useData(`/businesses/${business.id}/sales/${encodeURIComponent(saleId)}`)
  if (error) return <Alert>{error}</Alert>
  if (!sale) return <Loading />
  const money = (v) => formatMoney(v, business.currency)

  return (
    <>
      <PageHeader title={`Sale ${sale.reference}`} action={<Button onClick={() => window.print()}>Print</Button>}>
        {formatDate(sale.saleDate, true)} · recorded by {sale.recordedBy}{sale.customerName && ` · customer ${sale.customerName}`}
      </PageHeader>
      <Card className="max-w-2xl">
        <p className="mb-3 font-semibold">{business.name}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 font-medium">Item</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Price</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sale.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-2">{i.name}</td>
                  <td className="py-2 text-right">{i.quantity}</td>
                  <td className="py-2 text-right">{money(i.unitPrice)}</td>
                  <td className="py-2 text-right">{money(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(sale.subtotal)}</dd></div>
          {Number(sale.discount) > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{money(sale.discount)}</dd></div>}
          <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{money(sale.total)}</dd></div>
          <div className="flex justify-between"><dt>Paid by</dt><dd>{PAYMENT_LABELS[sale.paymentMethod]}{sale.paymentReference && ` (${sale.paymentReference})`}</dd></div>
        </dl>
        {sale.paymentMethod === 'mpesa' && <p className="mt-3 text-xs text-slate-500">M-Pesa details are recorded as typed and have not been verified.</p>}
      </Card>
      <Link to=".." relative="path" className="mt-4 inline-block text-sm underline">Back to sales</Link>
    </>
  )
}
