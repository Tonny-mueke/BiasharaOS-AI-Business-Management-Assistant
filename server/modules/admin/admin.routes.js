import { Router } from 'express'
import { requireAuth, requirePlatformAdmin } from '../../middleware/auth.js'
import { HttpError, ok, parse } from '../../utils/http.js'
import { listCategories } from '../categories/categories.service.js'
import * as schemas from './admin.schemas.js'
import * as service from './admin.service.js'

function businessId(req) {
  if (!/^[1-9]\d{0,15}$/.test(req.params.id)) throw new HttpError(404, 'Business not found.')
  return Number(req.params.id)
}

export function adminRoutes() {
  const router = Router()
  router.use(requireAuth, requirePlatformAdmin)

  router.get('/dashboard', async (req, res) => {
    ok(res, await service.getDashboard())
  })

  router.get('/businesses', async (req, res) => {
    ok(res, await service.listBusinesses(parse(schemas.businessListSchema, req.query)))
  })

  router.post('/businesses', async (req, res) => {
    const input = parse(schemas.adminBusinessSchema, req.body)
    ok(res, { id: await service.createForOwner(req.user.id, input) }, 201)
  })

  router.get('/businesses/:id', async (req, res) => {
    ok(res, await service.getBusinessDetails(businessId(req)))
  })

  router.patch('/businesses/:id/status', async (req, res) => {
    const id = businessId(req)
    await service.setStatus(req.user.id, id, parse(schemas.statusSchema, req.body))
    ok(res, await service.getBusinessDetails(id))
  })

  router.get('/categories', async (req, res) => {
    ok(res, await listCategories({ activeOnly: false }))
  })

  router.post('/categories', async (req, res) => {
    await service.createCategory(req.user.id, parse(schemas.newCategorySchema, req.body))
    ok(res, { saved: true }, 201)
  })

  router.put('/categories/:key', async (req, res) => {
    const input = parse(schemas.categorySchema, req.body)
    await service.updateCategory(req.user.id, req.params.key, input)
    ok(res, { saved: true })
  })

  router.get('/activity', async (req, res) => {
    ok(res, await service.listActivity(parse(schemas.pageSchema, req.query)))
  })

  return router
}
