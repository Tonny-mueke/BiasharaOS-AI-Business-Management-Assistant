import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Alert, Button, Card, Field, Loading, PageHeader, Stat } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { REPORT_ROLES } from '../../roles.js'
import { withoutBlanks } from '../../services/api.js'
import { formatMoney } from '../../utils.js'
import { EXPENSE_CATEGORIES, PAYMENT_LABELS } from '../expenses/categories.js'

const REVENUE = '#047857'
const SPENDING = '#b45309'

function shiftDate(text, days) {
  const [y, m, d] = text.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

async function download(path, filename) {
  const response = await fetch(`/api${path}`, { credentials: 'include' })
  if (!response.ok) {
    let message = 'The download failed.'
    try {
      message = (await response.json()).error?.message ?? message
    } catch {
      /* keep the general message */
    }
    throw new Error(message)
  }
  const url = URL.createObjectURL(await response.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function ReportsPage() {
  const { business } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [downloadError, setDownloadError] = useState(null)
  const query = new URLSearchParams(withoutBlanks({ from: params.get('from'), to: params.get('to') }))
  const base = `/businesses/${business.id}/reports`
  const { data, error } = useData(`${base}?${query}`)
  const money = (v) => formatMoney(v, business.currency)
  const shortMoney = (v) => new Intl.NumberFormat('en-KE', { notation: 'compact' }).format(v)

  if (!REPORT_ROLES.includes(business.role)) return <Alert>Reports are for owners and managers.</Alert>

  const setRange = (from, to) => setParams(withoutBlanks({ from, to }))
  const anchor = data?.period.to
  const csvQuery = `?${new URLSearchParams({ from: data?.period.from ?? '', to: data?.period.to ?? '' })}`

  async function save(kind, filename) {
    setDownloadError(null)
    try {
      await download(`${base}/export/${kind}.csv${kind === 'stock' ? '' : csvQuery}`, filename)
    } catch (failure) {
      setDownloadError(failure.message)
    }
  }

  return (
    <>
      <PageHeader title="Reports">Real figures from your sales and expenses, for the period you choose.</PageHeader>
      <Card className="mb-4">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="From" type="date" value={params.get('from') ?? data?.period.from ?? ''} onChange={(e) => setRange(e.target.value, params.get('to') ?? data?.period.to)} />
          <Field label="To" type="date" value={params.get('to') ?? data?.period.to ?? ''} onChange={(e) => setRange(params.get('from') ?? data?.period.from, e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setParams({})}>This month</Button>
            <Button variant="secondary" disabled={!anchor} onClick={() => setRange(shiftDate(anchor, -6), anchor)}>Last 7 days</Button>
            <Button variant="secondary" disabled={!anchor} onClick={() => setRange(shiftDate(anchor, -29), anchor)}>Last 30 days</Button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">Days follow your business time zone{data ? ` (${data.period.timezone})` : ''}. At most 366 days at a time.</p>
      </Card>
      <Alert>{error ?? downloadError}</Alert>
      {!data && !error && <Loading />}
      {data && <Report data={data} money={money} shortMoney={shortMoney} business={business} save={save} />}
    </>
  )
}

function Report({ data, money, shortMoney, business, save }) {
  const { totals, trend, topItems, paymentMethods, expensesByCategory, lowStock, period } = data
  const chartData = trend.map((d) => ({ ...d, revenue: Number(d.revenue), expenses: Number(d.expenses) }))
  const loss = totals.operatingProfitEstimate.startsWith('-')
  const tooltipMoney = (value) => money(value)

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenue (money taken)" value={money(totals.revenue)} />
        <Stat label="Cost of goods sold" value={money(totals.costOfGoodsSold)} />
        <Stat label="Gross profit" value={money(totals.grossProfit)} />
        <Stat label="Expenses" value={money(totals.expenses)} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`rounded-xl border p-4 ${loss ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
          <p className="text-sm text-slate-600">Operating profit (estimate)</p>
          <p className="mt-1 text-2xl font-bold">{money(totals.operatingProfitEstimate)}</p>
        </div>
        <Stat label="Sales made" value={totals.salesCount} />
        <Stat label="Average sale" value={money(totals.averageSale)} />
        <Stat label="Discounts given" value={money(totals.discounts)} />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Revenue is not profit. Gross profit = revenue − cost of goods sold. Operating profit estimate = gross profit − recorded expenses. It is an
        estimate for your own planning, not an accounting or tax statement.
      </p>
      {totals.productsWithoutCost > 0 && (
        <div className="mt-3">
          <Alert kind="info">
            {totals.productsWithoutCost} product(s) sold in this period have no purchase cost set, so their cost counted as 0 and profit may be too high.{' '}
            <Link to={`/app/${business.id}/items`} className="underline">Add costs</Link>
          </Alert>
        </div>
      )}

      <Card title={`Revenue and expenses per day, ${period.from} to ${period.to}`} className="mt-6">
        <div className="h-72" role="img" aria-label="Line chart of daily revenue and expenses">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="date" fontSize={12} tickFormatter={(d) => d.slice(5)} minTickGap={24} />
              <YAxis fontSize={12} width={48} tickFormatter={shortMoney} />
              <Tooltip formatter={tooltipMoney} />
              <Legend />
              <Line type="monotone" dataKey="revenue" name="Revenue" stroke={REVENUE} strokeWidth={2} dot={chartData.length <= 31} />
              <Line type="monotone" dataKey="expenses" name="Expenses" stroke={SPENDING} strokeWidth={2} strokeDasharray="5 3" dot={chartData.length <= 31} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Card title="Best sellers (by sales value)">
          {topItems.length === 0 ? (
            <p className="text-sm text-slate-500">No sales in this period.</p>
          ) : (
            <>
              <div className="h-64" role="img" aria-label="Bar chart of best selling items">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topItems.map((i) => ({ ...i, salesValue: Number(i.salesValue) }))} layout="vertical" margin={{ left: 8 }}>
                    <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" fontSize={12} tickFormatter={shortMoney} />
                    <YAxis type="category" dataKey="name" width={110} fontSize={12} />
                    <Tooltip formatter={tooltipMoney} />
                    <Bar dataKey="salesValue" name="Sales value" fill={REVENUE} radius={[0, 4, 4, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-slate-500">
                  <tr><th className="py-1 font-medium">Item</th><th className="py-1 text-right font-medium">Sold</th><th className="py-1 text-right font-medium">Sales value</th><th className="py-1 text-right font-medium">Gross profit</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topItems.map((i) => (
                    <tr key={i.itemId}><td className="py-1">{i.name}</td><td className="text-right">{i.quantity}</td><td className="text-right">{money(i.salesValue)}</td><td className="text-right">{money(i.grossProfit)}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">Item figures are before any discount given on the whole sale.</p>
            </>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="How customers paid">
            {paymentMethods.length === 0 ? (
              <p className="text-sm text-slate-500">No sales in this period.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {paymentMethods.map((p) => (
                  <li key={p.method} className="flex justify-between py-2"><span>{PAYMENT_LABELS[p.method]} ({p.count})</span><span className="font-medium">{money(p.total)}</span></li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Where the expenses went">
            {expensesByCategory.length === 0 ? (
              <p className="text-sm text-slate-500">No expenses in this period.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {expensesByCategory.map((e) => (
                  <li key={e.category} className="flex justify-between py-2"><span>{EXPENSE_CATEGORIES[e.category] ?? e.category} ({e.count})</span><span className="font-medium">{money(e.total)}</span></li>
                ))}
              </ul>
            )}
          </Card>
          {business.inventoryEnabled && (
            <Card title="Needs restocking">
              {lowStock.length === 0 ? (
                <p className="text-sm text-slate-500">Nothing is low on stock.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {lowStock.map((i) => (
                    <li key={i.id} className="flex justify-between py-2"><span>{i.name}</span><span>{i.quantity} left (reorder at {i.reorderLevel})</span></li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      <Card title="Download as CSV (opens in Excel)" className="mt-6">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => save('sales', `sales_${period.from}_to_${period.to}.csv`)}>Sales</Button>
          <Button variant="secondary" onClick={() => save('expenses', `expenses_${period.from}_to_${period.to}.csv`)}>Expenses</Button>
          {business.inventoryEnabled && <Button variant="secondary" onClick={() => save('stock', 'stock.csv')}>Current stock</Button>}
        </div>
        <p className="mt-2 text-xs text-slate-500">Sales files include customer names. Keep downloaded files private.</p>
      </Card>
    </>
  )
}
