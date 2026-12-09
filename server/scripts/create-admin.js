// The only way to create a platform administrator. There is no web endpoint.
import readline from 'node:readline'
import { Writable } from 'node:stream'
import { pool, withTransaction } from '../config/db.js'
import { registerSchema } from '../modules/auth/auth.schemas.js'
import { createUser } from '../modules/auth/auth.service.js'

let hidden = false
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding)
    done()
  },
})
const input = readline.createInterface({ input: process.stdin, output, terminal: true })

function ask(question, secret = false) {
  return new Promise((resolve) => {
    input.question(question, (answer) => {
      if (hidden) process.stdout.write('\n')
      hidden = false
      resolve(answer)
    })
    hidden = secret // set after the question has been printed
  })
}

try {
  const fullName = await ask('Admin full name: ')
  const email = await ask('Admin email: ')
  const password = await ask('Password (8+ characters, not shown as you type): ', true)
  const again = await ask('Repeat password: ', true)
  if (password !== again) throw new Error('The passwords do not match.')

  const parsed = registerSchema.safeParse({ fullName, email, password, acceptTerms: true })
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join('; '))

  await withTransaction(async (db) => {
    const user = await createUser(parsed.data, db)
    await db.execute('INSERT INTO platform_admins (user_id) VALUES (?)', [user.id])
  })
  console.log('Platform administrator created.')
} catch (error) {
  console.error(`Not created: ${error.message}`)
  process.exitCode = 1
} finally {
  input.close()
  await pool.end()
}
