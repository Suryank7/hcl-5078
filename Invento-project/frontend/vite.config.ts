import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      // Development convenience: the browser talks to the gateway.
      '/api': {
        target: process.env.VITE_DEV_GATEWAY ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
