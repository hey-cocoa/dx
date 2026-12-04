import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base 用相对路径，构建产物可直接部署到 Cloudflare Pages / 任意静态目录
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    host: true,
  },
})
