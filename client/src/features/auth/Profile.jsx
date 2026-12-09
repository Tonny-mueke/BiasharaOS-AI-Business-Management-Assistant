import { useState } from 'react'
import { Alert, Button, Card, Field, PageHeader } from '../../components/ui.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'

export default function Profile({ title = 'Profile' }) {
  const { user, refresh } = useAuth()
  const [details, setDetails] = useState({ fullName: user.fullName, phone: user.phone ?? '' })
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })

  const profile = useSubmit(async () => {
    await api('/auth/profile', { method: 'PUT', body: withoutBlanks(details) })
    await refresh()
  })
  const password = useSubmit(async () => {
    await api('/auth/password', { method: 'PUT', body: passwords })
    setPasswords({ currentPassword: '', newPassword: '' })
  })

  return (
    <>
      <PageHeader title={title}>{user.email}</PageHeader>
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Your details">
          <form onSubmit={profile.submit} className="space-y-4" noValidate>
            <Alert>{profile.error?.message}</Alert>
            {profile.done && <Alert kind="success">Details saved.</Alert>}
            <Field label="Full name" value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} error={profile.fieldError('fullName')} />
            <Field label="Phone" type="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} error={profile.fieldError('phone')} />
            <Button type="submit" disabled={profile.busy}>Save details</Button>
          </form>
        </Card>
        <Card title="Change password">
          <form onSubmit={password.submit} className="space-y-4" noValidate>
            <Alert>{password.error?.message}</Alert>
            {password.done && <Alert kind="success">Password changed. Other devices were logged out.</Alert>}
            <Field label="Current password" type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} error={password.fieldError('currentPassword')} />
            <Field label="New password" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} error={password.fieldError('newPassword')} />
            <Button type="submit" disabled={password.busy}>Change password</Button>
          </form>
        </Card>
      </div>
    </>
  )
}
