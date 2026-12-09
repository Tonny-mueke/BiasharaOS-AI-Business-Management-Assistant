import mysql from 'mysql2/promise'
import { config } from './env.js'

export const pool = mysql.createPool({
  ...config.db,
  charset: 'utf8mb4',
  timezone: 'Z',
  connectionLimit: 5, // small on purpose: kind to a modest laptop
  decimalNumbers: false, // money stays as exact strings, never floating point
})

// Store and read all timestamps as UTC.
pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'")
})

/** Runs `work` inside one transaction: everything is saved, or nothing is. */
export async function withTransaction(work, db = pool) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
