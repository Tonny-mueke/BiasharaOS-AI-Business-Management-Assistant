import { Router } from 'express'
import { SALES_ROLES, SALES_VIEW_ALL } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { HttpError, ok, parse } from '../../utils/http.js'
import { createSaleSchema, saleListSchema } from './sales.schemas.js'
import * as service from './sales.service.js'

// Mounted at /api/businesses/:businessId/sales after requireMembership.
export function saleRoutes() {
  const router = Router()
  const sellers = requireRole(...SALES_ROLES)

  router.get('/', sellers, async (req, res) => {
    ok(res, await service.listSales(req.business.id, req.user, req.business.role, parse(saleListSchema, req.query)))
  })
  router.get('/summary', requireRole(...SALES_VIEW_ALL), async (req, res) => {
    ok(res, await service.getSummary(req.business.id))
  })
  router.post('/', sellers, async (req, res) => {
    const input = parse(createSaleSchema, req.body)
    const { sale, created } = await service.createSale(req.business.id, req.user, req.business.role, input)
    ok(res, sale, created ? 201 : 200)
  })
  router.get('/:id', sellers, async (req, res) => {
    if (!/^[1-9]\d{0,15}$/.test(req.params.id)) throw new HttpError(404, 'Sale not found.')
    ok(res, await service.getSale(req.business.id, req.user, req.business.role, Number(req.params.id)))
  })

  return router
}
