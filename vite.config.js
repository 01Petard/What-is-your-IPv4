import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api/ip': {
        target: 'https://ipwho.is',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/ip/, '')
      }
    }
  }
})
