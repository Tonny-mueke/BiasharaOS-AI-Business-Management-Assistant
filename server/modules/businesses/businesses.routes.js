import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import { requireMembership, requireRole } from '../../middleware/tenant.js'
import { ok, parse } from '../../utils/http.js'
import {
  createBusinessSchema,
  updateBusinessSchema,
  updateSettingsSchema,
} from './businesses.schemas.js'
import { expenseRoutes } from '../expenses/expenses.routes.js'
import { itemRoutes } from '../items/items.routes.js'
import { saleRoutes } from '../sales/sales.routes.js'
import * as service from './businesses.service.js'

export function businessRoutes() {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    ok(res, await service.listBusinessesForUser(req.user.id))
  })

  router.post('/', async (req, res) => {
    const id = await service.createBusiness(req.user.id, parse(createBusinessSchema, req.body))
    ok(res, await service.getBusiness(id), 201)
  })

  const owner = [requireMembership, requireRole('owner')]

  router.use('/:businessId/items', requireMembership, itemRoutes())
  router.use('/:businessId/sales', requireMembership, saleRoutes())
  router.use('/:businessId/expenses', requireMembership, expenseRoutes())

  router.get('/:businessId', requireMembership, async (req, res) => {
    ok(res, {
      ...(await service.getBusiness(req.business.id)),
      role: req.business.role,
      memberCount: await service.countMembers(req.business.id),
    })
  })

  router.put('/:businessId', owner, async (req, res) => {
    await service.updateBusiness(req.business.id, parse(updateBusinessSchema, req.body))
    ok(res, await service.getBusiness(req.business.id))
  })

  router.get('/:businessId/settings', owner, async (req, res) => {
    ok(res, await service.getSettings(req.business.id))
  })

  router.put('/:businessId/settings', owner, async (req, res) => {
    await service.updateSettings(req.business.id, parse(updateSettingsSchema, req.body))
    ok(res, await service.getSettings(req.business.id))
  })

  return router
}
