import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const ipProxy = {
  '/api/ip': {
    target: 'https://ipwho.is',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api\/ip/, '') || '/'
  }
}

export default defineConfig({
  plugins: [vue()],
  server: { proxy: ipProxy },
  preview: { proxy: ipProxy }
})
