import { Router } from 'express'
import { clearSession, readSession, requireAuth, startSession } from '../../middleware/auth.js'
import { authLimiter } from '../../middleware/security.js'
import { ok, parse } from '../../utils/http.js'
import { listBusinessesForUser } from '../businesses/businesses.service.js'
import {
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  registerSchema,
} from './auth.schemas.js'
import {
  changePassword,
  checkCredentials,
  createUser,
  endAllSessions,
  updateProfile,
} from './auth.service.js'

export function authRoutes({ authLimit } = {}) {
  const router = Router()
  const limiter = authLimiter(authLimit)

  router.post('/register', limiter, async (req, res) => {
    const user = await createUser(parse(registerSchema, req.body))
    startSession(res, user)
    ok(res, { userId: user.id }, 201)
  })

  router.post('/login', limiter, async (req, res) => {
    const user = await checkCredentials(parse(loginSchema, req.body))
    startSession(res, user)
    ok(res, { userId: user.id })
  })

  router.post('/logout', async (req, res) => {
    const user = await readSession(req)
    if (user) await endAllSessions(user.id)
    clearSession(res)
    ok(res, { loggedOut: true })
  })

  router.get('/me', requireAuth, async (req, res) => {
    ok(res, { user: req.user, businesses: await listBusinessesForUser(req.user.id) })
  })

  router.put('/profile', requireAuth, async (req, res) => {
    await updateProfile(req.user.id, parse(profileSchema, req.body))
    ok(res, { saved: true })
  })

  router.put('/password', requireAuth, limiter, async (req, res) => {
    const user = await changePassword(req.user.id, parse(passwordChangeSchema, req.body))
    startSession(res, user)
    ok(res, { saved: true })
  })

  return router
}
