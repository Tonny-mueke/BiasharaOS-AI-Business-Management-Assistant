import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pool } from './config/db.js'
import { config } from './config/env.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { checkOrigin } from './middleware/security.js'
import { adminRoutes } from './modules/admin/admin.routes.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { businessRoutes } from './modules/businesses/businesses.routes.js'
import { listCategories } from './modules/categories/categories.service.js'
import { ok } from './utils/http.js'

export function createApp(options = {}) {
  const app = express()
  if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy)

  app.use(helmet())
  app.use(cors({ origin: config.frontendOrigin, credentials: true }))
  app.use(express.json({ limit: '20kb' }))
  app.use(cookieParser())
  app.use(checkOrigin)

  app.get('/api/health', async (req, res) => {
    let database = 'connected'
    try {
      await pool.query('SELECT 1')
    } catch (error) {
      database = 'unavailable'
      console.error(`Database check failed: ${error.code ?? error.message}`)
    }
    ok(res, { api: 'running', database }, database === 'connected' ? 200 : 503)
  })

  app.get('/api/business-categories', async (req, res) => {
    ok(res, await listCategories())
  })

  app.use('/api/auth', authRoutes(options))
  app.use('/api/businesses', businessRoutes())
  app.use('/api/admin', adminRoutes())

  app.use(notFound)
  app.use(errorHandler)
  return app
}
