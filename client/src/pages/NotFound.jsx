import { Link } from 'react-router'
import { buttonClass } from '../components/ui.jsx'

export default function NotFound() {
  return (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/" className={`${buttonClass()} mt-6`}>
        Go to the home page
      </Link>
    </div>
  )
}
