import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true, // the API only trusts this address
    // The browser talks to one address; Vite forwards /api to Express.
    proxy: { '/api': 'http://127.0.0.1:5000' },
  },
})
