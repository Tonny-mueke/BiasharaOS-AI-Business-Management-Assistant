import { Field } from '../../components/ui.jsx'
import { emptyProfile } from './profile.js'

export default function ProfileFields({ form, setForm, fieldError }) {
  const bind = (name) => ({
    value: form[name] ?? emptyProfile[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    error: fieldError(name),
  })
  return (
    <>
      <Field label="Business name" placeholder="Bahari Mini Mart" {...bind('name')} />
      <Field label="Business phone" type="tel" placeholder="0712 345 678" {...bind('phone')} />
      <Field label="Business email (optional)" type="email" {...bind('email')} />
      <Field label="Physical location" placeholder="Links Road, Nyali" {...bind('location')} />
      <Field label="County or town (optional)" placeholder="Mombasa" {...bind('county')} />
      <Field label="Description (optional)" as="textarea" rows={3} {...bind('description')} />
    </>
  )
}
