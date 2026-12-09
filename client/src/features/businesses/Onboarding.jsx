import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, Button, Card } from '../../components/ui.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import CategorySelect from './CategorySelect.jsx'
import ProfileFields from './ProfileFields.jsx'
import { emptyProfile } from './profile.js'

export default function Onboarding() {
  const [form, setForm] = useState({ ...emptyProfile, category: '' })
  const { businesses, refresh, logout } = useAuth()
  const navigate = useNavigate()

  const { submit, busy, error, fieldError } = useSubmit(async () => {
    const business = await api('/businesses', { method: 'POST', body: withoutBlanks(form) })
    await refresh()
    navigate(`/app/${business.id}`)
  })

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="mb-4 flex justify-between text-sm">
        {businesses.length > 0 ? (
          <Link to="/app" className="underline">Back to dashboard</Link>
        ) : (
          <span />
        )}
        <button type="button" className="underline" onClick={logout}>Log out</button>
      </div>
      <Card>
        <h1 className="mb-4 text-xl font-bold">Register your business</h1>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{error?.message}</Alert>
          <CategorySelect value={form.category} onChange={(category) => setForm({ ...form, category })} error={fieldError('category')} />
          <ProfileFields form={form} setForm={setForm} fieldError={fieldError} />
          <p className="text-sm text-slate-500">Currency: KES (Kenyan Shillings)</p>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Creating…' : 'Create business'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
