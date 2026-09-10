/**
 * Drizzle client — postgres-js + Drizzle, wrapped for the Effect.ts layer.
 *
 * The Effect `Database` service (`database.ts`) is the only thing that imports
 * this client; NestJS providers construct the service once and inject it. We use
 * a single shared pool (lazy) so the gateway, HTTP handlers, and seed all share
 * one connection.
 */

import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import * as schema from './schema.js'

const GLOBAL_KEY = '__fulala_db__' as const

function g(): Record<string, unknown> {
  return globalThis as unknown as Record<string, unknown>
}

export type DB = PostgresJsDatabase<typeof schema>

export interface DbHandle {
  db: DB
  sql: ReturnType<typeof postgres>
}

/**
 * Lazily build (or return the cached) db handle. Reads DATABASE_URL from the
 * environment; falls back to the docker-compose local postgres.
 */
export function getDb(): DbHandle {
  const existing = g()[GLOBAL_KEY] as DbHandle | undefined
  if (existing) return existing

  const url = process.env.DATABASE_URL ?? 'postgres://fulala:fulala@localhost:5432/fulala'
  const sql = postgres(url, { max: 10 })
  const db = drizzle(sql, { schema })
  const handle: DbHandle = { db, sql }
  g()[GLOBAL_KEY] = handle
  return handle
}

export function closeDb(): Promise<void> {
  const existing = g()[GLOBAL_KEY] as DbHandle | undefined
  if (!existing) return Promise.resolve()
  delete g()[GLOBAL_KEY]
  return existing.sql.end({ timeout: 5 })
}

export { schema }
