/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The local QA Academy server (FastAPI, see server/). `npm run dev` starts both.
    proxy: {
      '/api': 'http://127.0.0.1:8200',
      // FastAPI's interactive API docs
      '/docs': 'http://127.0.0.1:8200',
      '/openapi.json': 'http://127.0.0.1:8200',
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
})
