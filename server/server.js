import { createApp } from './app.js'
import { pool } from './config/db.js'
import { config } from './config/env.js'

const server = createApp().listen(config.port, (error) => {
  if (error) {
    console.error(`Could not start: ${error.message}`)
    process.exit(1)
  }
  console.log(`BiasharaOS API running on http://localhost:${config.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => pool.end().then(() => process.exit(0)))
  })
}
