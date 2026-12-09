import { useState } from 'react'
import { useParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader, StatusBadge } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import { formatDate } from '../../utils.js'
import { actionLabel } from './labels.js'

function StatusForm({ business, reload }) {
  const choices = ['active', 'suspended', 'inactive'].filter((s) => s !== business.status)
  const [status, setStatus] = useState(choices[0])
  const [reason, setReason] = useState('')
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    if (!window.confirm(`Change ${business.name} to ${status}?`)) return
    await api(`/admin/businesses/${business.id}/status`, {
      method: 'PATCH',
      body: withoutBlanks({ status, reason: reason.trim() }),
    })
    reload()
  })
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Alert>{error?.message}</Alert>
      <Field label="New status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
        {choices.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </Field>
      <Field label={status === 'active' ? 'Reason (optional)' : 'Reason'} value={reason} onChange={(e) => setReason(e.target.value)} error={fieldError('reason')} maxLength={300} />
      <Button type="submit" variant={status === 'active' ? 'primary' : 'danger'} disabled={busy}>
        Change status
      </Button>
    </form>
  )
}

export default function BusinessDetail() {
  const { id } = useParams()
  const { data, error, reload } = useData(`/admin/businesses/${encodeURIComponent(id)}`)
  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  return (
    <>
      <PageHeader title={data.name} action={<StatusBadge status={data.status} />}>
        {data.categoryLabel} · registered {formatDate(data.createdAt)}
      </PageHeader>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <Card title="Registration details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm break-words">
            <dt className="text-slate-500">Phone</dt><dd>{data.phone}</dd>
            <dt className="text-slate-500">Email</dt><dd className="break-all">{data.email ?? 'Not added'}</dd>
            <dt className="text-slate-500">Location</dt><dd>{[data.location, data.county].filter(Boolean).join(', ')}</dd>
            <dt className="text-slate-500">Description</dt><dd>{data.description ?? 'Not added'}</dd>
            <dt className="text-slate-500">Members</dt><dd>{data.memberCount}</dd>
            {data.owners.map((o) => (
              <div key={o.email} className="contents">
                <dt className="text-slate-500">Owner</dt>
                <dd className="break-all">{o.fullName} ({o.email})</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Account status">
          <StatusForm key={data.status} business={data} reload={reload} />
        </Card>
      </div>
      <Card title="History" className="mt-6">
        <ul className="divide-y divide-slate-100 text-sm">
          {data.history.map((h) => (
            <li key={h.id} className="py-2">
              <span className="font-medium">{actionLabel(h.action)}</span> by {h.actor} · {formatDate(h.createdAt, true)}
              {h.details && <p className="text-slate-500">{h.details}</p>}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
