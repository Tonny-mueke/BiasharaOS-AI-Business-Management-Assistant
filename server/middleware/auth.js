import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { pool } from '../config/db.js'
import { HttpError } from '../utils/http.js'

export const SESSION_COOKIE = 'biashara_session'

const cookieOptions = {
  httpOnly: true, // page scripts cannot read the token
  sameSite: 'lax',
  secure: config.isProduction, // HTTPS only in production
  path: '/',
}

export function startSession(res, user) {
  const token = jwt.sign({ tv: user.token_version }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: `${config.sessionHours}h`,
  })
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: config.sessionHours * 60 * 60 * 1000,
  })
}

export function clearSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions)
}

/** Returns the signed-in user, or null. Always re-checked against the database. */
export async function readSession(req) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) return null

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
  } catch {
    return null
  }

  const [rows] = await pool.execute(
    `SELECT u.id, u.full_name, u.email, u.phone, u.account_status, u.token_version,
            pa.user_id IS NOT NULL AS is_platform_admin
       FROM users u
       LEFT JOIN platform_admins pa ON pa.user_id = u.id
      WHERE u.id = ?`,
    [payload.sub],
  )
  const user = rows[0]
  if (!user || user.account_status !== 'active' || user.token_version !== payload.tv) return null

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
    isPlatformAdmin: Boolean(user.is_platform_admin),
  }
}

export async function requireAuth(req, res, next) {
  const user = await readSession(req)
  if (!user) {
    clearSession(res)
    throw new HttpError(401, 'Please log in to continue.')
  }
  req.user = user
  next()
}

export function requirePlatformAdmin(req, res, next) {
  if (!req.user?.isPlatformAdmin) throw new HttpError(403, 'You do not have access to this area.')
  next()
}
