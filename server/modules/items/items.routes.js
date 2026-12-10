import { Router } from 'express'
import { ITEM_MANAGERS } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { HttpError, ok, parse } from '../../utils/http.js'
import * as schemas from './items.schemas.js'
import * as service from './items.service.js'

function itemId(req) {
  if (!/^[1-9]\d{0,15}$/.test(req.params.id)) throw new HttpError(404, 'Item not found.')
  return Number(req.params.id)
}

// Mounted at /api/businesses/:businessId/items after requireMembership, so req.business
// is the business this user really belongs to.
export function itemRoutes() {
  const router = Router()
  const manage = requireRole(...ITEM_MANAGERS)

  router.get('/', async (req, res) => {
    ok(res, await service.listItems(req.business.id, req.business.role, parse(schemas.itemListSchema, req.query)))
  })
  router.get('/summary', async (req, res) => ok(res, await service.getSummary(req.business.id)))
  router.get('/categories', async (req, res) => ok(res, await service.listCategories(req.business.id)))
  router.post('/categories', manage, async (req, res) => {
    ok(res, await service.createCategory(req.business.id, parse(schemas.itemCategorySchema, req.body)), 201)
  })

  router.post('/', manage, async (req, res) => {
    ok(res, await service.createItem(req.business.id, req.business.role, parse(schemas.createItemSchema, req.body), req.user.id), 201)
  })
  router.get('/:id', async (req, res) => {
    ok(res, await service.getItem(req.business.id, req.business.role, itemId(req)))
  })
  router.put('/:id', manage, async (req, res) => {
    const input = parse(schemas.updateItemSchema, req.body)
    ok(res, await service.updateItem(req.business.id, req.business.role, itemId(req), input))
  })
  router.patch('/:id/status', manage, async (req, res) => {
    const { status } = parse(schemas.itemStatusSchema, req.body)
    ok(res, await service.setItemStatus(req.business.id, req.business.role, itemId(req), status))
  })

  return router
}
