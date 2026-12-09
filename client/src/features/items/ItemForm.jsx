import { useState } from 'react'
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router'
import { Alert, Button, Card, Field, Loading, PageHeader } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'
import { useSubmit } from '../../hooks/useSubmit.js'
import { api, withoutBlanks } from '../../services/api.js'
import { ITEM_MANAGERS } from './roles.js'

const whole = (v) => (v === '' ? '' : Number(v))

function Editor({ business, item }) {
  const editing = Boolean(item)
  const navigate = useNavigate()
  const base = `/businesses/${business.id}/items`
  const { data: categories, reload: reloadCategories } = useData(`${base}/categories`)
  const [form, setForm] = useState({
    type: item?.type ?? (business.sells === 'services' ? 'service' : 'product'),
    name: item?.name ?? '',
    sku: item?.sku ?? '',
    categoryId: item?.categoryId ?? '',
    description: item?.description ?? '',
    sellingPrice: item?.sellingPrice ?? '',
    purchaseCost: item?.purchaseCost ?? '',
    quantity: '',
    reorderLevel: item?.reorderLevel ?? '',
    durationMinutes: item?.durationMinutes ?? '',
  })
  const [newCategory, setNewCategory] = useState('')
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })

  const isProduct = form.type === 'product'
  const tracked = isProduct && business.inventoryEnabled
  const label = isProduct ? 'product' : 'service'

  const { submit, busy, error, fieldError } = useSubmit(async () => {
    const body = withoutBlanks({
      ...form,
      categoryId: whole(form.categoryId),
      quantity: tracked && !editing ? whole(form.quantity) : '',
      reorderLevel: tracked ? whole(form.reorderLevel) : '',
      durationMinutes: isProduct ? '' : whole(form.durationMinutes),
    })
    if (editing) delete body.type
    await api(editing ? `${base}/${item.id}` : base, { method: editing ? 'PUT' : 'POST', body })
    navigate('..', { relative: 'path' })
  })

  const addCategory = useSubmit(async () => {
    const created = await api(`${base}/categories`, { method: 'POST', body: { name: newCategory } })
    reloadCategories()
    setForm((current) => ({ ...current, categoryId: created.id }))
    setNewCategory('')
  })

  return (
    <>
      <PageHeader title={editing ? `Edit ${item.name}` : `Add ${label}`} />
      <Card className="max-w-xl">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{error?.message}</Alert>
          {!editing && business.sells === 'both' && (
            <Field label="Type" as="select" value={form.type} onChange={set('type')} error={fieldError('type')}>
              <option value="product">Product</option>
              <option value="service">Service</option>
            </Field>
          )}
          <Field label="Name" value={form.name} onChange={set('name')} error={fieldError('name')} maxLength={150} />
          <Field label="SKU or code (optional)" value={form.sku} onChange={set('sku')} error={fieldError('sku')} maxLength={60} />
          <Field label="Category (optional)" as="select" value={form.categoryId} onChange={set('categoryId')} error={fieldError('categoryId')}>
            <option value="">No category</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Field>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="New category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} error={addCategory.error?.message} maxLength={80} />
            </div>
            <Button variant="secondary" disabled={addCategory.busy || newCategory.trim().length < 2} onClick={addCategory.submit}>
              Add category
            </Button>
          </div>
          <Field label="Description (optional)" as="textarea" rows={3} value={form.description} onChange={set('description')} error={fieldError('description')} />
          <Field label={`Selling price (${business.currency})`} inputMode="decimal" placeholder="250.00" value={form.sellingPrice} onChange={set('sellingPrice')} error={fieldError('sellingPrice')} />
          <Field label={`${isProduct ? 'Purchase cost' : 'Cost to you'} (${business.currency}, optional)`} inputMode="decimal" hint="Used for profit estimates. Only owners and managers can see it." value={form.purchaseCost} onChange={set('purchaseCost')} error={fieldError('purchaseCost')} />
          {tracked && (
            <>
              {editing ? (
                <p className="text-sm text-slate-600">
                  Stock on hand: <strong>{item.quantity}</strong>. Stock changes will be recorded as stock movements (coming in Phase 5).
                </p>
              ) : (
                <Field label="Opening stock quantity" type="number" min="0" step="1" value={form.quantity} onChange={set('quantity')} error={fieldError('quantity')} />
              )}
              <Field label="Reorder level" type="number" min="0" step="1" hint="You will be warned when stock falls to this number." value={form.reorderLevel} onChange={set('reorderLevel')} error={fieldError('reorderLevel')} />
            </>
          )}
          {!isProduct && (
            <Field label="Estimated duration in minutes (optional)" type="number" min="1" step="1" value={form.durationMinutes} onChange={set('durationMinutes')} error={fieldError('durationMinutes')} />
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : `Save ${label}`}</Button>
            <Button variant="secondary" onClick={() => navigate('..', { relative: 'path' })}>Cancel</Button>
          </div>
        </form>
      </Card>
    </>
  )
}

function EditLoader({ business, itemId }) {
  const { data, error } = useData(`/businesses/${business.id}/items/${encodeURIComponent(itemId)}`)
  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />
  return <Editor key={data.id} business={business} item={data} />
}

export default function ItemForm() {
  const { business } = useOutletContext()
  const { itemId } = useParams()
  if (!ITEM_MANAGERS.includes(business.role)) return <Navigate to={`/app/${business.id}/items`} replace />
  return itemId ? <EditLoader business={business} itemId={itemId} /> : <Editor business={business} item={null} />
}
