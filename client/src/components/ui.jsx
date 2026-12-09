import { useId } from 'react'

const BUTTON = {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800',
  secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
  danger: 'bg-red-700 text-white hover:bg-red-800',
}

export function buttonClass(variant = 'primary') {
  return `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 ${BUTTON[variant]}`
}

export function Button({ variant, className = '', type = 'button', ...props }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />
}

const CONTROL =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:border-emerald-600 focus:outline-2 focus:outline-emerald-600'

export function Field({ label, error, hint, as = 'input', ...props }) {
  const id = useId()
  const Control = as
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <Control id={id} className={CONTROL} aria-invalid={Boolean(error)} {...props} />
      {hint && !error && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}

export function Checkbox({ label, error, ...props }) {
  return (
    <div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5 size-4 accent-emerald-700" {...props} />
        <span>{label}</span>
      </label>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}

export function Card({ title, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      {title && <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>}
      {children}
    </section>
  )
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null
  const style =
    kind === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : kind === 'info'
        ? 'border-sky-200 bg-sky-50 text-sky-900'
        : 'border-red-200 bg-red-50 text-red-800'
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${style}`}>
      {children}
    </p>
  )
}

export function Loading() {
  return (
    <p role="status" className="p-6 text-center text-slate-500">
      Loading…
    </p>
  )
}

export function PageHeader({ title, children, action }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {children && <p className="mt-1 text-slate-600">{children}</p>}
      </div>
      {action}
    </header>
  )
}

const STATUS = {
  active: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-800',
  inactive: 'bg-slate-200 text-slate-700',
}

export function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS[status]}`}>
      {status}
    </span>
  )
}

export function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

export function Pager({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages === 1) return null
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page} of {pages}
      </span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  )
}
