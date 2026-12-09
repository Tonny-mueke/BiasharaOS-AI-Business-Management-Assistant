import { pool } from '../config/db.js'
import { HttpError } from '../utils/http.js'

// The ID in the URL is only a request. Access comes from a membership row that
// links the signed-in user to that business.
export async function requireMembership(req, res, next) {
  const id = req.params.businessId
  const notFound = new HttpError(404, 'Business not found.')
  if (!/^[1-9]\d{0,15}$/.test(id)) throw notFound

  const [rows] = await pool.execute(
    `SELECT m.role, b.status
       FROM business_memberships m
       JOIN businesses b ON b.id = m.business_id
      WHERE m.business_id = ? AND m.user_id = ? AND m.status = 'active'`,
    [id, req.user.id],
  )
  // Same answer for "does not exist" and "not yours", so IDs cannot be probed.
  if (!rows[0]) throw notFound
  if (rows[0].status !== 'active') {
    throw new HttpError(403, `This business is ${rows[0].status}. Contact BiasharaOS support.`)
  }

  req.business = { id: Number(id), role: rows[0].role }
  next()
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.business?.role)) {
      throw new HttpError(403, 'Your role does not allow this action.')
    }
    next()
  }
}
