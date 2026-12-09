import { Field } from '../../components/ui.jsx'
import { useData } from '../../hooks/useData.js'

export default function CategorySelect({ value, onChange, error }) {
  const { data, error: loadError } = useData('/business-categories')
  const chosen = data?.find((c) => c.key === value)
  return (
    <Field
      label="Business category"
      as="select"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={loadError ?? error}
      hint={
        chosen &&
        `Your workspace will use “${chosen.itemLabel}” and inventory will be ${chosen.inventoryEnabled ? 'on' : 'off'}.`
      }
    >
      <option value="">Choose a category</option>
      {data?.map((c) => (
        <option key={c.key} value={c.key}>
          {c.label}
        </option>
      ))}
    </Field>
  )
}
