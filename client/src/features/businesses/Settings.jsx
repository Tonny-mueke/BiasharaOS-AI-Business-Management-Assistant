import { useState } from 'react'
import { Navigate, useOutletContext } from 'react-router'
import { Alert, Button, Card, Checkbox, Field, Loading, PageHeader } from '../../components/ui.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import ProfileFields from './ProfileFields.jsx'
import { emptyProfile } from './profile.js'

function ProfileForm({ business, reload }) {
  const { refresh } = useAuth()
  const [form, setForm] = useState(() =>
    Object.fromEntries(Object.keys(emptyProfile).map((k) => [k, business[k] ?? ''])),
  )
  const { submit, busy, error, done, fieldError } = useSubmit(async () => {
    await api(`/businesses/${business.id}`, { method: 'PUT', body: withoutBlanks(form) })
    reload()
    await refresh()
  })
  return (
    <Card title="Business profile">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error?.message}</Alert>
        {done && <Alert kind="success">Business profile saved.</Alert>}
        <ProfileFields form={form} setForm={setForm} fieldError={fieldError} />
        <Button type="submit" disabled={busy}>Save profile</Button>
      </form>
    </Card>
  )
}

function PreferencesForm({ business, settings, reload }) {
  const [form, setForm] = useState({
    inventoryEnabled: settings.inventoryEnabled,
    timezone: settings.timezone,
  })
  const { submit, busy, error, done, fieldError } = useSubmit(async () => {
    await api(`/businesses/${business.id}/settings`, { method: 'PUT', body: form })
    reload()
  })
  return (
    <Card title="Preferences">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error?.message}</Alert>
        {done && <Alert kind="success">Preferences saved.</Alert>}
        {settings.sells === 'services' ? (
          <p className="text-sm text-slate-600">Inventory is not used by service businesses.</p>
        ) : (
          <Checkbox label="Track inventory (stock screens arrive in Phase 5)" checked={form.inventoryEnabled} onChange={(e) => setForm({ ...form, inventoryEnabled: e.target.checked })} />
        )}
        <Field label="Time zone" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} error={fieldError('timezone')} />
        <Button type="submit" disabled={busy}>Save preferences</Button>
      </form>
    </Card>
  )
}

function Preferences({ business, reload }) {
  const { data, error } = useData(`/businesses/${business.id}/settings`)
  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />
  return <PreferencesForm business={business} settings={data} reload={reload} />
}

export default function Settings() {
  const { business, reload } = useOutletContext()
  if (business.role !== 'owner') return <Navigate to={`/app/${business.id}`} replace />
  return (
    <>
      <PageHeader title="Business settings">{business.name}</PageHeader>
      <div className="grid items-start gap-6 md:grid-cols-2" key={business.id}>
        <ProfileForm business={business} reload={reload} />
        <Preferences business={business} reload={reload} />
      </div>
    </>
  )
}
