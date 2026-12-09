import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, Button, Card, Checkbox, Field } from '../../components/ui.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'

export default function Register() {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', acceptTerms: false })
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const set = (e) => {
    const { name, type, checked, value } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  const { submit, busy, error, fieldError } = useSubmit(async () => {
    await api('/auth/register', { method: 'POST', body: withoutBlanks(form) })
    await refresh()
    navigate('/onboarding')
  })

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <Card>
        <h1 className="mb-1 text-xl font-bold">Create your account</h1>
        <p className="mb-4 text-sm text-slate-600">Step 1 of 2. Your business comes next.</p>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{error?.message}</Alert>
          <Field label="Full name" name="fullName" autoComplete="name" value={form.fullName} onChange={set} error={fieldError('fullName')} />
          <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={set} error={fieldError('email')} />
          <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" placeholder="0712 345 678" value={form.phone} onChange={set} error={fieldError('phone')} />
          <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters" value={form.password} onChange={set} error={fieldError('password')} />
          <Checkbox
            name="acceptTerms"
            checked={form.acceptTerms}
            onChange={set}
            error={fieldError('acceptTerms')}
            label={<>I accept the <Link to="/terms" target="_blank" className="underline">terms and conditions</Link></>}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
