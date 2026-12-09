import { pool } from '../config/db.js'
import { migrate } from '../database/migrate.js'

try {
  const count = await migrate(pool, console.log)
  console.log(count ? `Done. ${count} migration(s) applied.` : 'Database is already up to date.')
} catch (error) {
  console.error(`Migration failed (${error.code ?? 'error'}): ${error.message}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
