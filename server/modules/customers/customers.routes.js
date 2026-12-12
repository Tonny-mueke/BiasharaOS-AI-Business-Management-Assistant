import { Router } from 'express'
import { SALES_ROLES, SALES_VIEW_ALL } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { HttpError, ok, parse } from '../../utils/http.js'
import { customerListSchema, customerSchema, customerStatusSchema } from './customers.schemas.js'
import * as service from './customers.service.js'

function customerId(req) {
  if (!/^[1-9]\d{0,15}$/.test(req.params.id)) throw new HttpError(404, 'Customer not found.')
  return Number(req.params.id)
}

// Mounted at /api/businesses/:businessId/customers after requireMembership.
export function customerRoutes() {
  const router = Router()
  const sellers = requireRole(...SALES_ROLES) // anyone who sells can find or add a customer
  const managers = requireRole(...SALES_VIEW_ALL)

  router.get('/', sellers, async (req, res) => {
    ok(res, await service.listCustomers(req.business.id, req.business.role, parse(customerListSchema, req.query)))
  })
  router.post('/', sellers, async (req, res) => {
    ok(res, await service.createCustomer(req.business.id, req.business.role, parse(customerSchema, req.body)), 201)
  })
  router.get('/:id', sellers, async (req, res) => {
    ok(res, await service.getCustomer(req.business.id, req.business.role, customerId(req)))
  })
  router.get('/:id/sales', managers, async (req, res) => {
    const { page } = parse(customerListSchema.pick({ page: true }), req.query)
    ok(res, await service.listCustomerSales(req.business.id, customerId(req), page))
  })
  router.put('/:id', managers, async (req, res) => {
    ok(res, await service.updateCustomer(req.business.id, req.business.role, customerId(req), parse(customerSchema, req.body)))
  })
  router.patch('/:id/status', managers, async (req, res) => {
    const { status } = parse(customerStatusSchema, req.body)
    ok(res, await service.setCustomerStatus(req.business.id, req.business.role, customerId(req), status))
  })

  return router
}
