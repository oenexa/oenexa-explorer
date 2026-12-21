/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  base: process.env.BASE_URL || '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/rpc': {
        target: 'http://localhost:8545',
        changeOrigin: true,
        rewrite: (reqPath) => reqPath.replace(/^\/rpc/, ''),
      },
      '/api': {
        target: 'http://localhost:8545',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://localhost:8545',
        ws: true,
        changeOrigin: true,
      },
      '/healthz': {
        target: 'http://localhost:8545',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: process.env.OUT_DIR ? path.resolve(__dirname, process.env.OUT_DIR) : 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('/scheduler/') ||
            id.includes('\\scheduler\\')
          ) {
            return 'vendor-react'
          }
          if (
            id.includes('/recharts/') ||
            id.includes('\\recharts\\') ||
            id.includes('/d3-') ||
            id.includes('\\d3-')
          ) {
            return 'vendor-charts'
          }
          if (
            id.includes('/motion/') ||
            id.includes('\\motion\\') ||
            id.includes('/framer-motion/') ||
            id.includes('\\framer-motion\\')
          ) {
            return 'vendor-motion'
          }
          if (id.includes('@radix-ui')) {
            return 'vendor-radix'
          }
          if (
            id.includes('@tanstack/react-query') ||
            id.includes('react-router') ||
            id.includes('react-hook-form') ||
            id.includes('zustand')
          ) {
            return 'vendor-state'
          }
          return undefined
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/test/**/*.{test,spec}.{ts,tsx}'],
  },
})
