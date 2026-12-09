import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Button, Card, Field, PageHeader } from '../../components/ui.jsx'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import CategorySelect from '../businesses/CategorySelect.jsx'
import ProfileFields from '../businesses/ProfileFields.jsx'
import { emptyProfile } from '../businesses/profile.js'

export default function NewBusiness() {
  const [form, setForm] = useState({ ...emptyProfile, category: '', ownerEmail: '' })
  const navigate = useNavigate()
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    const { id } = await api('/admin/businesses', { method: 'POST', body: withoutBlanks(form) })
    navigate(`/admin/businesses/${id}`)
  })
  return (
    <>
      <PageHeader title="Add business">For an owner who has already registered an account.</PageHeader>
      <Card className="max-w-lg">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{error?.message}</Alert>
          <Field label="Owner’s account email" type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} error={fieldError('ownerEmail')} />
          <CategorySelect value={form.category} onChange={(category) => setForm({ ...form, category })} error={fieldError('category')} />
          <ProfileFields form={form} setForm={setForm} fieldError={fieldError} />
          <Button type="submit" disabled={busy}>Create business</Button>
        </form>
      </Card>
    </>
  )
}
