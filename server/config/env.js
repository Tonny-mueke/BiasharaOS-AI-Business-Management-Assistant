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
  // How many reverse proxies sit in front of the API (0 when none). Needed for correct rate limiting online.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  // Optional AI assistant. Leave AI_PROVIDER as "none" (or unset) to run without it.
  AI_PROVIDER: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['none', 'anthropic', 'openai']).default('none')),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_BASE_URL: z.string().optional(),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
  throw new Error(
    `Configuration problem. Check server/.env (copy it from server/.env.example):\n${problems.join('\n')}`,
  )
}

const env = parsed.data

// The AI assistant is optional. A half-finished setup switches it off instead of stopping the app.
function aiSettings() {
  const provider = env.AI_PROVIDER
  const apiKey = env.AI_API_KEY?.trim() || undefined
  const model = env.AI_MODEL?.trim() || undefined
  const baseUrl = env.AI_BASE_URL?.trim() || undefined
  if (provider === 'none') return { provider, enabled: false }
  if (!apiKey || !model) {
    return { provider, enabled: false, problem: 'AI_API_KEY and AI_MODEL must both be set.' }
  }
  if (baseUrl) {
    try {
      if (new URL(baseUrl).protocol !== 'https:' && env.NODE_ENV === 'production') throw new Error('not https')
    } catch {
      return { provider, enabled: false, problem: 'AI_BASE_URL must be a valid https address.' }
    }
  }
  return { provider, enabled: true, apiKey, model, baseUrl }
}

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
  trustProxy: env.TRUST_PROXY,
  ai: aiSettings(),
  bcryptRounds: env.NODE_ENV === 'test' ? 4 : 12,
}
