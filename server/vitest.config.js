import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false, // integration tests share one database
    hookTimeout: 30000,
    testTimeout: 20000,
  },
})
