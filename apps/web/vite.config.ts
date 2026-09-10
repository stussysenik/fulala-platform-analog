import { defineConfig } from 'vite'
import analog from '@analogjs/platform'
import UnoCSS from 'unocss/vite'
import { fileURLToPath } from 'node:url'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:3000'
  return {
    plugins: [
      analog({
        ssr: true,
        nitro: { preset: 'node-server' },
        tsconfig: fileURLToPath(new URL('./tsconfig.app.json', import.meta.url)),
        // Prerender the static routes explicitly. Discovery/crawling is off —
        // it boots a nitro server per route and hangs in constrained sandboxes.
        prerender: { routes: ['/'] },
      }),
      UnoCSS(),
    ],
    resolve: {
      mainFields: ['module'],
    },
    server: {
      port: 4200,
      proxy: {
        // Proxy API + Socket.io traffic to the NestJS server so the browser
        // talks same-origin /api/* (no CORS, cookies just work).
        '/api': { target: apiTarget, changeOrigin: true },
        '/socket.io': { target: apiTarget, changeOrigin: true, ws: true },
      },
    },
    build: {
      target: 'es2022',
    },
  }
})
