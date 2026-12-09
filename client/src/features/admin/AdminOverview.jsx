import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Alert, Card, Loading, PageHeader, Stat } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'

export default function AdminOverview() {
  const { data, error } = useData('/admin/dashboard')
  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />
  const { businesses, users, registrationsByMonth } = data

  return (
    <>
      <PageHeader title="Platform overview">Registration figures from the database.</PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Registered businesses" value={businesses.total} />
        <Stat label="Active" value={businesses.active} />
        <Stat label="Suspended" value={businesses.suspended} />
        <Stat label="Inactive" value={businesses.inactive} />
        <Stat label="New in the last 30 days" value={businesses.newLast30Days} />
        <Stat label="User accounts" value={users} />
      </div>
      <Card title="Business registrations by month (UTC)" className="mt-6">
        {registrationsByMonth.length === 0 ? (
          <p className="text-slate-500">No registrations in the last six months.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={registrationsByMonth}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} width={32} />
                <Tooltip />
                <Bar dataKey="registrations" name="Registrations" fill="#4f46e5" maxBarSize={48} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </>
  )
}
