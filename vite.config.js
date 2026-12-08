import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

function ipApi() {
  const middleware = async (req, res, next) => {
    if (!req.url?.startsWith('/api/ip')) return next()

    try {
      const target = String(new URL(req.url, 'http://localhost').searchParams.get('ip') ?? '').trim()
      const response = await fetch(`https://ipwho.is/${target}`)
      const body = await response.text()

      res.statusCode = response.status
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.end(body)
    } catch {
      res.statusCode = 502
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ success: false, message: 'upstream unavailable' }))
    }
  }

  return {
    name: 'ip-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    }
  }
}

export default defineConfig({
  plugins: [vue(), ipApi()]
})
