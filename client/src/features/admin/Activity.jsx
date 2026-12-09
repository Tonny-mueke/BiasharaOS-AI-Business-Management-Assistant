import { useState } from 'react'
import { Alert, Card, Loading, PageHeader, Pager } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { formatDate } from '../../utils.js'
import { actionLabel } from './labels.js'

export default function Activity() {
  const [page, setPage] = useState(1)
  const { data, error } = useData(`/admin/activity?page=${page}`)
  return (
    <>
      <PageHeader title="Platform activity">Registrations and administrator actions.</PageHeader>
      <Alert>{error}</Alert>
      {!data && !error && <Loading />}
      {data && (
        <Card>
          {data.items.length === 0 ? (
            <p className="text-slate-500">Nothing has happened yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {data.items.map((a) => (
                <li key={a.id} className="py-3">
                  <p>
                    <span className="font-semibold">{actionLabel(a.action)}</span>
                    {a.business && ` · ${a.business}`}
                  </p>
                  <p className="text-slate-500">
                    {a.actor} · {formatDate(a.createdAt, true)}
                    {a.details && ` · ${a.details}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Pager {...data} onChange={setPage} />
        </Card>
      )}
    </>
  )
}
