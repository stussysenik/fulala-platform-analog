/**
 * Effect.ts Database service — the IO edge between pure domain logic and Postgres.
 *
 * Every repository call is wrapped in `Effect.tryPromise` so failures surface as
 * typed errors (`DbError`, `NotFoundError`) instead of thrown exceptions. NestJS
 * providers build a `Layer` from the singleton Drizzle client and inject it into
 * handlers. The domain layer never sees a query — it only sees these effects.
 */

import { Context, Effect, Layer } from 'effect'
import { eq, and, asc, desc, sql, type SQL } from 'drizzle-orm'
import { getDb, type DB } from './client.js'
import { DbError, NotFoundError } from './errors.js'
import {
  type Category,
  type MenuItem,
  type Order,
  type OrderLine,
  type Payment,
  type User,
  type Session,
  categories,
  menuItems,
  orders,
  orderLines,
  payments,
  orderLedger,
  ledgerHead,
  users,
  sessions,
  type NewOrder,
  type NewOrderLine,
  type NewUser,
  type NewSession,
} from './schema.js'

export interface Database {
  readonly _tag: 'Database'
  readonly listCategories: () => Effect.Effect<Category[], DbError>
  readonly listMenuItems: (activeOnly?: boolean) => Effect.Effect<MenuItem[], DbError>
  readonly getMenuItem: (id: string) => Effect.Effect<MenuItem, NotFoundError | DbError>
  readonly getOrder: (id: string) => Effect.Effect<Order & { lines: OrderLine[]; payments: Payment[] }, NotFoundError | DbError>
  readonly listOpenOrders: () => Effect.Effect<Order[], DbError>
  readonly insertOrder: (order: NewOrder, lines: NewOrderLine[]) => Effect.Effect<void, DbError>
  readonly updateOrderStatus: (id: string, status: string) => Effect.Effect<void, DbError>
  readonly appendLedger: (event: typeof orderLedger.$inferInsert) => Effect.Effect<void, DbError>
  readonly getLedgerHead: (orderId: string) => Effect.Effect<string, DbError>
  readonly setLedgerHead: (orderId: string, hash: string) => Effect.Effect<void, DbError>
  // ── Auth ───────────────────────────────────────────────────────────────────
  readonly getUserByEmail: (email: string) => Effect.Effect<User | undefined, DbError>
  readonly getUserById: (id: string) => Effect.Effect<User | undefined, DbError>
  readonly createUser: (user: NewUser) => Effect.Effect<void, DbError>
  readonly createSession: (session: NewSession) => Effect.Effect<void, DbError>
  readonly getSessionByToken: (token: string) => Effect.Effect<Session | undefined, DbError>
  readonly deleteSession: (token: string) => Effect.Effect<void, DbError>
  readonly purgeExpiredSessions: () => Effect.Effect<void, DbError>
}

export const Database = Context.Tag('Database')<Database, Database>()

/**
 * Nest injection token for the Database service. Context.Tag produces a class
 * token that doesn't propagate across Nest module boundaries, so we expose the
 * layer's value under this string token and inject it with @Inject(DATA_TOKEN).
 */
export const DATA_TOKEN = 'FULALA_DATABASE'

function tryDb<T>(f: (db: DB) => Promise<T>): Effect.Effect<T, DbError> {
  return Effect.tryPromise({
    try: () => f(getDb().db),
    catch: cause =>
      new DbError({ message: cause instanceof Error ? cause.message : String(cause), cause }),
  })
}

function tryFind<T extends { id?: string }>(
  f: (db: DB) => Promise<T | undefined>,
  entity: string,
  id?: string,
): Effect.Effect<T, NotFoundError | DbError> {
  return Effect.tryPromise({
    try: () => f(getDb().db),
    catch: cause =>
      new DbError({ message: cause instanceof Error ? cause.message : String(cause), cause }),
  }).pipe(
    Effect.flatMap(row => (row ? Effect.succeed(row) : Effect.fail(new NotFoundError({ entity, id })))),
  )
}

export const databaseLive: Database = {
  _tag: 'Database',
  listCategories: () => tryDb(db => db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder))),
  listMenuItems: (activeOnly = true) =>
    tryDb(db => {
      const q = db.select().from(menuItems)
      const base = q.orderBy(asc(menuItems.categoryId), asc(menuItems.sortOrder))
      if (!activeOnly) return base
      return db
        .select()
        .from(menuItems)
        .where(and(eq(menuItems.isAvailable, true), sql`${menuItems.archivedAt} IS NULL`))
        .orderBy(asc(menuItems.categoryId), asc(menuItems.sortOrder))
    }),
  getMenuItem: id => tryFind(async db => {
    const [row] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1)
    return row
  }, 'MenuItem', id),
  getOrder: id =>
    tryFind(async db => {
      const [row] = await db.select().from(orders).where(eq(orders.id, id)).limit(1)
      if (!row) return undefined
      const lines = await db.select().from(orderLines).where(eq(orderLines.orderId, id)).orderBy(asc(orderLines.sortOrder))
      const p = await db.select().from(payments).where(eq(payments.orderId, id))
      return { ...row, lines, payments: p }
    }, 'Order', id),
  listOpenOrders: () =>
    tryDb(db =>
      db
        .select()
        .from(orders)
        .where(sql`${orders.status} IN ('confirmed','preparing','ready')`)
        .orderBy(asc(orders.dueAt)),
    ),
  insertOrder: (order, lines) =>
    tryDb(async db => {
      await db.insert(orders).values(order)
      if (lines.length > 0) await db.insert(orderLines).values(lines)
    }),
  updateOrderStatus: (id, status) => tryDb(db => db.update(orders).set({ status }).where(eq(orders.id, id))),
  appendLedger: event => tryDb(db => db.insert(orderLedger).values(event)),
  getLedgerHead: orderId =>
    tryDb(async db => {
      const [row] = await db.select().from(ledgerHead).where(eq(ledgerHead.orderId, orderId)).limit(1)
      return row?.hash ?? '0'.repeat(64)
    }),
  setLedgerHead: (orderId, hash) =>
    tryDb(db =>
      db
        .insert(ledgerHead)
        .values({ orderId, hash, updatedAt: Date.now() })
        .onConflictDoUpdate({ target: ledgerHead.orderId, set: { hash, updatedAt: Date.now() } }),
    ),
  // ── Auth ───────────────────────────────────────────────────────────────────
  getUserByEmail: email =>
    tryDb(async db => {
      const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1)
      return row
    }),
  getUserById: id =>
    tryDb(async db => {
      const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
      return row
    }),
  createUser: user => tryDb(db => db.insert(users).values(user)),
  createSession: session => tryDb(db => db.insert(sessions).values(session)),
  getSessionByToken: token =>
    tryDb(async db => {
      const [row] = await db.select().from(sessions).where(eq(sessions.token, token)).limit(1)
      return row
    }),
  deleteSession: token => tryDb(db => db.delete(sessions).where(eq(sessions.token, token))),
  purgeExpiredSessions: () => tryDb(db => db.delete(sessions).where(sql`${sessions.expiresAt} < ${Date.now()}`)),
}

export const DatabaseLive: Layer.Layer<Database> = Layer.succeed(Database, databaseLive)
