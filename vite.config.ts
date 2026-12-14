/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  base: process.env.BASE_URL || './',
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
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/test/**/*.{test,spec}.{ts,tsx}'],
  },
})
