import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const managementTarget = env.MANAGEMENT_API_URL || 'http://localhost:8081'
  const gatewayTarget = env.GATEWAY_API_URL || 'http://localhost:8080'
  const analyticsTarget = env.ANALYTICS_API_URL || 'http://localhost:8082'

  return {
    plugins: [react()],
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      testTimeout: 15000,
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    },
    server: {
      port: 5173,
      proxy: {
        '/backend/management': {
          target: managementTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/backend\/management/, ''),
        },
        '/backend/gateway': {
          target: gatewayTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/backend\/gateway/, ''),
        },
        '/backend/analytics': {
          target: analyticsTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/backend\/analytics/, ''),
        },
      },
    },
  }
})