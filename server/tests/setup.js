import dotenv from 'dotenv'

dotenv.config({ quiet: true })

process.env.NODE_ENV = 'test'
// Point every test at the test database, never at your real one.
process.env.DB_NAME = process.env.DB_NAME_TEST || 'biasharaos_test'
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-1234567890'
process.env.FRONTEND_URL = 'http://localhost:5173'
