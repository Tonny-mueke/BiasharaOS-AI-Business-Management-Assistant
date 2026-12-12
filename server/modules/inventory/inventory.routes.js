import { Router } from 'express'
import { STOCK_ROLES } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { ok, parse } from '../../utils/http.js'
import { adjustmentSchema, movementListSchema } from './inventory.schemas.js'
import * as service from './inventory.service.js'

// Mounted at /api/businesses/:businessId/inventory after requireMembership.
export function inventoryRoutes() {
  const router = Router()
  router.use(requireRole(...STOCK_ROLES))

  router.get('/summary', async (req, res) => ok(res, await service.getStockSummary(req.business.id)))
  router.get('/movements', async (req, res) => {
    ok(res, await service.listMovements(req.business.id, parse(movementListSchema, req.query)))
  })
  router.post('/adjustments', async (req, res) => {
    ok(res, await service.adjustStock(req.business.id, req.user.id, parse(adjustmentSchema, req.body)), 201)
  })

  return router
}
