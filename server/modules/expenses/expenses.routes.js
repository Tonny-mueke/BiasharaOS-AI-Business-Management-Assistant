import { Router } from 'express'
import { EXPENSE_ROLES } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { HttpError, ok, parse } from '../../utils/http.js'
import { expenseListSchema, expenseSchema, reverseSchema } from './expenses.schemas.js'
import * as service from './expenses.service.js'

function expenseId(req) {
  if (!/^[1-9]\d{0,15}$/.test(req.params.id)) throw new HttpError(404, 'Expense not found.')
  return Number(req.params.id)
}

// Mounted at /api/businesses/:businessId/expenses after requireMembership.
export function expenseRoutes() {
  const router = Router()
  router.use(requireRole(...EXPENSE_ROLES))

  router.get('/', async (req, res) => ok(res, await service.listExpenses(req.business.id, parse(expenseListSchema, req.query))))
  router.get('/summary', async (req, res) => ok(res, await service.getSummary(req.business.id)))
  router.post('/', async (req, res) => {
    ok(res, await service.createExpense(req.business.id, req.user.id, parse(expenseSchema, req.body)), 201)
  })
  router.get('/:id', async (req, res) => ok(res, await service.getExpense(req.business.id, expenseId(req))))
  router.put('/:id', async (req, res) => {
    ok(res, await service.updateExpense(req.business.id, expenseId(req), parse(expenseSchema, req.body)))
  })
  router.post('/:id/reverse', async (req, res) => {
    ok(res, await service.reverseExpense(req.business.id, req.user.id, expenseId(req), parse(reverseSchema, req.body)))
  })

  return router
}
