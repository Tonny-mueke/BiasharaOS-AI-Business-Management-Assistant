import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

// Each file holds exactly ONE statement. MySQL 8 applies a single CREATE/ALTER
// completely or not at all, so a failed migration leaves nothing half-done.
// Files never use "IF NOT EXISTS": an unexpected existing table stops the run
// instead of being silently reused. Never edit a file that has already run;
// add a new one.
export async function migrate(db, log = () => {}) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  const [rows] = await db.query('SELECT name FROM schema_migrations')
  const applied = new Set(rows.map((row) => row.name))
  const files = (await readdir(directory)).filter((f) => f.endsWith('.sql')).sort()

  let count = 0
  for (const file of files) {
    if (applied.has(file)) continue
    await db.query(await readFile(path.join(directory, file), 'utf8'))
    await db.execute('INSERT INTO schema_migrations (name) VALUES (?)', [file])
    log(`Applied ${file}`)
    count += 1
  }
  return count
}
