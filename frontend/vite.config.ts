import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The browser calls /api on this same server and Vite passes it on to
    // FastAPI, so the code never needs to know the backend's address.
    proxy: { '/api': process.env.API_TARGET ?? 'http://localhost:8000' },
  },
})
