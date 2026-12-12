import { Navigate, Route, Routes } from 'react-router'
import { RequireAdmin, RequireUser } from './components/Guards.jsx'
import Activity from './features/admin/Activity.jsx'
import AdminOverview from './features/admin/AdminOverview.jsx'
import BusinessDetail from './features/admin/BusinessDetail.jsx'
import Businesses from './features/admin/Businesses.jsx'
import Categories from './features/admin/Categories.jsx'
import NewBusiness from './features/admin/NewBusiness.jsx'
import Login from './features/auth/Login.jsx'
import Profile from './features/auth/Profile.jsx'
import Register from './features/auth/Register.jsx'
import Onboarding from './features/businesses/Onboarding.jsx'
import Settings from './features/businesses/Settings.jsx'
import AssistantPage from './features/assistant/AssistantPage.jsx'
import CustomerDetail from './features/customers/CustomerDetail.jsx'
import CustomersPage from './features/customers/CustomersPage.jsx'
import ExpensesPage from './features/expenses/ExpensesPage.jsx'
import InventoryPage from './features/inventory/InventoryPage.jsx'
import ItemForm from './features/items/ItemForm.jsx'
import ItemsPage from './features/items/ItemsPage.jsx'
import ReportsPage from './features/reports/ReportsPage.jsx'
import NewSale from './features/sales/NewSale.jsx'
import SaleDetail from './features/sales/SaleDetail.jsx'
import SalesPage from './features/sales/SalesPage.jsx'
import Overview from './features/dashboard/Overview.jsx'
import { useAuth } from './hooks/useAuth.js'
import AdminLayout from './layouts/AdminLayout.jsx'
import BusinessLayout from './layouts/BusinessLayout.jsx'
import PublicLayout from './layouts/PublicLayout.jsx'
import Landing from './pages/Landing.jsx'
import NotFound from './pages/NotFound.jsx'
import Terms from './pages/Terms.jsx'

/** Sends a signed-in person to the right starting page. */
function Home() {
  const { user, businesses } = useAuth()
  if (businesses.length > 0) return <Navigate to={`/app/${businesses[0].id}`} replace />
  return <Navigate to={user.isPlatformAdmin ? '/admin' : '/onboarding'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/login" element={<Login key="user" />} />
        <Route path="/admin/login" element={<Login key="admin" admin />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route element={<RequireUser />}>
        <Route path="/app" element={<Home />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/app/:businessId" element={<BusinessLayout />}>
          <Route index element={<Overview />} />
          <Route path="items" element={<ItemsPage />} />
          <Route path="items/new" element={<ItemForm />} />
          <Route path="items/:itemId" element={<ItemForm />} />
          <Route path="sales" element={<SalesPage />} />
          <Route path="sales/new" element={<NewSale />} />
          <Route path="sales/:saleId" element={<SaleDetail />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:customerId" element={<CustomerDetail />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<RequireUser loginPath="/admin/login" />}>
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="businesses" element={<Businesses />} />
            <Route path="businesses/new" element={<NewBusiness />} />
            <Route path="businesses/:id" element={<BusinessDetail />} />
            <Route path="categories" element={<Categories />} />
            <Route path="activity" element={<Activity />} />
            <Route path="settings" element={<Profile title="Settings" />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
