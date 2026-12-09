import { Boxes, ChartColumn, Package, Receipt, ShoppingCart, Users } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClass } from '../components/ui.jsx'
import { useData } from '../hooks/useData.js'

const AVAILABLE = [
  'Create your account and log in securely',
  'Register one or more businesses',
  'Choose a category that sets up your workspace',
  'Update your business profile and settings',
]

const PLANNED = [
  { icon: Package, title: 'Products and services', text: 'A single list for what you sell.' },
  { icon: ShoppingCart, title: 'Sales', text: 'Record sales and how customers paid.' },
  { icon: Receipt, title: 'Expenses', text: 'Keep track of what you spend.' },
  { icon: Boxes, title: 'Inventory', text: 'Stock levels and low-stock warnings.' },
  { icon: Users, title: 'Customers', text: 'Contacts and purchase history.' },
  { icon: ChartColumn, title: 'Reports', text: 'Sales, expenses and profit estimates.' },
]

export default function Landing() {
  const { data: categories } = useData('/business-categories')
  return (
    <>
      <section className="bg-emerald-50 px-4 py-16 text-center">
        <h1 className="mx-auto max-w-2xl text-3xl font-bold text-balance text-slate-900 sm:text-5xl">
          Run your business from one place
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
          BiasharaOS is a business management system for shops, salons, eateries and service
          businesses, starting in Kenya.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register" className={buttonClass()}>
            Register your business
          </Link>
          <Link to="/login" className={buttonClass('secondary')}>
            Log in
          </Link>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="text-2xl font-bold">Available now</h2>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-slate-700">
          {AVAILABLE.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h2 className="mt-10 text-2xl font-bold">Coming next</h2>
        <p className="text-slate-600">These are still being built.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLANNED.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 p-4">
              <Icon className="text-emerald-700" aria-hidden="true" />
              <h3 className="mt-2 font-semibold">{title}</h3>
              <p className="text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {categories?.length > 0 && (
        <section id="categories" className="bg-slate-50 px-4 py-12">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-2xl font-bold">Made for many kinds of business</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((c) => (
                <li key={c.key} className="rounded-lg border border-slate-200 bg-white p-3 text-sm font-medium">
                  {c.label}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="about" className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="text-2xl font-bold">About</h2>
        <p className="mt-3 max-w-2xl text-slate-700">
          One shared system that adapts to your business instead of a separate app for every trade.
          It uses Kenyan Shillings by default and works in a phone or laptop browser.
        </p>
      </section>
    </>
  )
}
