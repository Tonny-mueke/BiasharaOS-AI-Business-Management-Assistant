import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Alert, Button, Card, Field } from '../../components/ui.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api } from '../../services/api.js'

export default function Login({ admin = false }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const { refresh, logout } = useAuth()
  const navigate = useNavigate()
  const from = useLocation().state?.from
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const { submit, busy, error, fieldError } = useSubmit(async () => {
    await api('/auth/login', { method: 'POST', body: form })
    const session = await refresh()
    if (admin && !session?.user.isPlatformAdmin) {
      await logout()
      throw new Error('This account is not a platform administrator.')
    }
    navigate(from ?? (admin ? '/admin' : '/app'), { replace: true })
  })

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <Card>
        <h1 className="mb-4 text-xl font-bold">
          {admin ? 'Platform administrator login' : 'Log in'}
        </h1>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{error?.message}</Alert>
          <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={set} error={fieldError('email')} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={set} error={fieldError('password')} />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        {!admin && (
          <p className="mt-4 text-sm">
            New here? <Link to="/register" className="font-semibold text-emerald-800 underline">Register</Link>
          </p>
        )}
      </Card>
    </div>
  )
}
