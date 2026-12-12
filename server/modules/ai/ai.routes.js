import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { REPORT_ROLES } from '../../config/roles.js'
import { requireRole } from '../../middleware/tenant.js'
import { ok, parse } from '../../utils/http.js'
import { askSchema } from './ai.schemas.js'
import * as service from './ai.service.js'

// Each question costs money, so one person can only ask so many per hour.
const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => `user-${req.user.id}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { message: 'You have asked a lot of questions. Please try again later.' } },
})

// Mounted at /api/businesses/:businessId/ai after requireMembership.
export function aiRoutes() {
  const router = Router()
  router.use(requireRole(...REPORT_ROLES))

  router.get('/status', (req, res) => ok(res, service.getStatus()))
  router.post('/ask', limiter, async (req, res) => {
    ok(res, await service.ask(req.business.id, parse(askSchema, req.body)))
  })

  return router
}
