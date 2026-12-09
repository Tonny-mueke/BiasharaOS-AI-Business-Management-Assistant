import { useState } from 'react'
import { Alert, Button, Card, Checkbox, Field, Loading, PageHeader } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api } from '../../services/api.js'

const BLANK = { key: '', label: '', sells: 'products', inventoryEnabled: false, itemLabel: 'Products', active: true }

function CategoryForm({ category, onSaved, onCancel }) {
  const editing = Boolean(category)
  const [form, setForm] = useState(() => {
    if (!category) return BLANK
    const { key, label, sells, inventoryEnabled, itemLabel, active } = category
    return { key, label, sells, inventoryEnabled, itemLabel, active }
  })
  const { submit, busy, error, fieldError } = useSubmit(async () => {
    const { key, ...fields } = form
    await api(editing ? `/admin/categories/${key}` : '/admin/categories', {
      method: editing ? 'PUT' : 'POST',
      body: editing ? fields : form,
    })
    onSaved()
  })
  const set = (changes) => setForm({ ...form, ...changes })

  return (
    <Card title={editing ? `Edit ${category.label}` : 'New category'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{error?.message}</Alert>
        {!editing && (
          <Field label="Key" hint="Lowercase letters, numbers and _. Cannot be changed later." value={form.key} onChange={(e) => set({ key: e.target.value })} error={fieldError('key')} />
        )}
        <Field label="Name" value={form.label} onChange={(e) => set({ label: e.target.value })} error={fieldError('label')} />
        <Field label="Sells" as="select" value={form.sells} onChange={(e) => set({ sells: e.target.value, inventoryEnabled: e.target.value === 'services' ? false : form.inventoryEnabled })}>
          <option value="products">Products</option>
          <option value="services">Services</option>
          <option value="both">Both</option>
        </Field>
        <Field label="What its items are called" value={form.itemLabel} onChange={(e) => set({ itemLabel: e.target.value })} error={fieldError('itemLabel')} />
        <Checkbox label="Inventory on by default" disabled={form.sells === 'services'} checked={form.inventoryEnabled} onChange={(e) => set({ inventoryEnabled: e.target.checked })} />
        <Checkbox label="Offered to new businesses" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>Save category</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}

export default function Categories() {
  const { data, error, reload } = useData('/admin/categories')
  // null = closed, 'new' = adding, otherwise the category being edited
  const [editing, setEditing] = useState(null)

  return (
    <>
      <PageHeader title="Business categories" action={<Button onClick={() => setEditing('new')}>New category</Button>}>
        Changes to defaults apply to businesses registered afterwards.
      </PageHeader>
      <Alert>{error}</Alert>
      {editing && (
        <div className="mb-6 max-w-lg">
          <CategoryForm
            key={editing === 'new' ? 'new' : editing.key}
            category={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              reload()
            }}
          />
        </div>
      )}
      {!data && !error && <Loading />}
      {data && (
        <Card>
          <ul className="divide-y divide-slate-100">
            {data.map((c) => (
              <li key={c.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{c.label} {!c.active && <span className="text-sm font-normal text-slate-500">(hidden)</span>}</p>
                  <p className="text-sm text-slate-500">
                    Sells {c.sells} · calls them “{c.itemLabel}” · inventory {c.inventoryEnabled ? 'on' : 'off'}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setEditing(c)}>Edit</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
