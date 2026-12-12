import { Router } from 'express'
import { REPORT_ROLES } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { ok, parse } from '../../utils/http.js'
import { toCsv } from '../../utils/csv.js'
import { rangeSchema } from './reports.schemas.js'
import * as service from './reports.service.js'

function sendCsv(res, { filename, headers, rows }) {
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  })
  res.send(toCsv(headers, rows))
}

// Mounted at /api/businesses/:businessId/reports after requireMembership.
export function reportRoutes() {
  const router = Router()
  router.use(requireRole(...REPORT_ROLES))

  router.get('/', async (req, res) => ok(res, await service.getReport(req.business.id, parse(rangeSchema, req.query))))
  router.get('/export/sales.csv', async (req, res) => {
    sendCsv(res, await service.exportSales(req.business.id, parse(rangeSchema, req.query)))
  })
  router.get('/export/expenses.csv', async (req, res) => {
    sendCsv(res, await service.exportExpenses(req.business.id, parse(rangeSchema, req.query)))
  })
  router.get('/export/stock.csv', async (req, res) => {
    sendCsv(res, await service.exportInventory(req.business.id))
  })

  return router
}
