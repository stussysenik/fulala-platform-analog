/**
 * Typed application configuration. Reads from the environment with sensible local
 * dev defaults so the app boots without a `.env` in docker-compose.
 */

export interface AppConfig {
  port: number
  databaseUrl: string
  corsOrigin: string
  nodeEnv: 'development' | 'production' | 'test'
  sessionSecret: string
}

export default (): AppConfig => ({
  port: Number.parseInt(process.env.PORT ?? '3000', 10),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://fulala:fulala@localhost:5432/fulala',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
  nodeEnv: (process.env.NODE_ENV as AppConfig['nodeEnv']) ?? 'development',
  sessionSecret: process.env.SESSION_SECRET ?? 'fulala-dev-session-secret-change-me',
})
