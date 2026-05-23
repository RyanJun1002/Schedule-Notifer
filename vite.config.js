import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    target: ['es2018', 'safari14'],
  },
  esbuild: {
    target: ['es2018', 'safari14'],
  },
  server: {
    port: 8080,
    host: true,
    strictPort: true,
    open: true,
  },
  preview: {
    port: 8080,
    strictPort: true,
  },
})
