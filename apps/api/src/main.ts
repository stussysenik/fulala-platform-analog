/**
 * API bootstrap — NestJS + Socket.io gateway registration.
 *
 * The HTTP server is the WebSocket gateway's transport; the RealtimeGateway
 * (registered as a platform-socket.io adapter) upgrades the same port. CORS is
 * locked to the web origin from config.
 */

import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { Logger } from '@nestjs/common'
import { AppModule } from './app.module.js'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true })
  const logger = new Logger('Bootstrap')

  // Namespace every route under /api (e.g. /api/orders, /api/auth). The web app
  // proxies /api/* to this server in dev; in production the same prefix lets a
  // frontier reverse-proxy route to the API by path.
  app.setGlobalPrefix('api', { exclude: ['health'] })

  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:4200'
  app.enableCors({ origin: corsOrigin, credentials: true })

  const port = Number.parseInt(process.env.PORT ?? '3000', 10)
  await app.listen(port)
  logger.log(`fulala-api listening on http://localhost:${port}`)
}

bootstrap().catch(err => {
  console.error('Bootstrap failed:', err)
  process.exit(1)
})
