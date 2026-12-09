import bcrypt from 'bcryptjs'
import { config } from '../../config/env.js'
import { pool } from '../../config/db.js'
import { HttpError } from '../../utils/http.js'

// Compared against when the email is unknown, so both failures take similar time.
const dummyHash = bcrypt.hashSync('not-a-real-password', config.bcryptRounds)

export async function createUser({ fullName, email, phone, password }, db = pool) {
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds)
  try {
    const [result] = await db.execute(
      `INSERT INTO users (full_name, email, phone, password_hash, terms_accepted_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [fullName, email, phone ?? null, passwordHash],
    )
    return { id: result.insertId, token_version: 0 }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, 'An account with this email already exists.')
    }
    throw error
  }
}

export async function checkCredentials({ email, password }) {
  const [rows] = await pool.execute(
    'SELECT id, password_hash, account_status, token_version FROM users WHERE email = ?',
    [email],
  )
  const user = rows[0]
  const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash)
  if (!user || !matches || user.account_status !== 'active') {
    throw new HttpError(401, 'Incorrect email or password.')
  }
  return user
}

/** Makes every existing token for this user invalid. */
export async function endAllSessions(userId) {
  await pool.execute('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [userId])
}

export async function updateProfile(userId, { fullName, phone }) {
  await pool.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
    fullName,
    phone ?? null,
    userId,
  ])
}

/** Changes the password and ends other sessions. Returns data for a new session. */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [userId])
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    // 400, not 401: the user is still signed in, they just mistyped.
    throw new HttpError(400, 'Your current password is not correct.')
  }
  const hash = await bcrypt.hash(newPassword, config.bcryptRounds)
  await pool.execute(
    'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?',
    [hash, userId],
  )
  const [[user]] = await pool.execute('SELECT id, token_version FROM users WHERE id = ?', [userId])
  return user
}
