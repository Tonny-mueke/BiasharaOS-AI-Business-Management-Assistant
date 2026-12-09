import { rateLimit } from 'express-rate-limit'
import { config } from '../config/env.js'
import { HttpError } from '../utils/http.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Cookies are sent automatically, so refuse changes requested by other websites.
export function checkOrigin(req, res, next) {
  const origin = req.get('origin')
  if (!SAFE_METHODS.has(req.method) && origin && origin !== config.frontendOrigin) {
    return next(new HttpError(403, 'Request blocked: unrecognised website.'))
  }
  next()
}

export function authLimiter(limit = 20) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new HttpError(429, 'Too many attempts. Please wait 15 minutes and try again.')),
  })
}
