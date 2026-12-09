import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
// Never overrides variables that are already set.
dotenv.config({ path: path.join(here, '..', '.env'), quiet: true })

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().min(1),
  JWT_SECRET: z
    .string()
    .min(32, 'must be at least 32 characters')
    .refine((v) => !v.startsWith('replace_'), 'is still the placeholder'),
  JWT_EXPIRES_HOURS: z.coerce.number().int().min(1).max(168).default(8),
  FRONTEND_URL: z.url().default('http://localhost:5173'),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
  throw new Error(
    `Configuration problem. Check server/.env (copy it from server/.env.example):\n${problems.join('\n')}`,
  )
}

const env = parsed.data

export const config = {
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  db: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  },
  jwtSecret: env.JWT_SECRET,
  sessionHours: env.JWT_EXPIRES_HOURS,
  frontendOrigin: new URL(env.FRONTEND_URL).origin,
  bcryptRounds: env.NODE_ENV === 'test' ? 4 : 12,
}
