/**
 * Effect.ts Database service — the IO edge between pure domain logic and Postgres.
 *
 * Every repository call is wrapped in `Effect.tryPromise` so failures surface as
 * typed errors (`DbError`, `NotFoundError`) instead of thrown exceptions. NestJS
 * providers build a `Layer` from the singleton Drizzle client and inject it into
 * handlers. The domain layer never sees a query — it only sees these effects.
 */

import { Context, Effect, Layer } from 'effect'
import { eq, and, asc, desc, sql, inArray, type SQL } from 'drizzle-orm'
import { getDb, type DB } from './client.js'
import { DbError, NotFoundError, ConflictError } from './errors.js'
import {
  type Category,
  type MenuItem,
  type Reservation,
  type Order,
  type OrderLine,
  type Payment,
  type User,
  type Session,
  type FloorPlan,
  type DiningTable,
  type QrCode,
  type TableSession,
  categories,
  menuItems,
  orders,
  orderLines,
  payments,
  orderLedger,
  ledgerHead,
  users,
  sessions,
  floorPlans,
  diningTables,
  qrCodes,
  tableSessions,
  reservations,
  type NewOrder,
  type NewOrderLine,
  type NewUser,
  type NewSession,
  type NewReservation,
} from './schema.js'

export interface Database {
  readonly _tag: 'Database'
  readonly listCategories: () => Effect.Effect<Category[], DbError>
  readonly listMenuItems: (activeOnly?: boolean) => Effect.Effect<MenuItem[], DbError>
  readonly getMenuItem: (id: string) => Effect.Effect<MenuItem, NotFoundError | DbError>
  readonly getOrder: (id: string) => Effect.Effect<Order & { lines: OrderLine[]; payments: Payment[] }, NotFoundError | DbError>
  readonly listOpenOrders: () => Effect.Effect<Order[], DbError>
  /** Open orders with their lines attached — what the KDS board renders. */
  readonly listOpenOrdersWithLines: () => Effect.Effect<Array<Order & { lines: OrderLine[] }>, DbError>
  /** Fetch the menu items referenced by a set of ids (for server-side pricing). */
  readonly getMenuItemsByIds: (ids: string[]) => Effect.Effect<MenuItem[], DbError>
  // ── Menu CMS ────────────────────────────────────────────────────────────────
  readonly createCategory: (input: NewCategoryInput) => Effect.Effect<Category, DbError>
  readonly updateCategory: (id: string, patch: Partial<Category>) => Effect.Effect<Category, NotFoundError | DbError>
  readonly createItem: (input: NewMenuItemInput) => Effect.Effect<MenuItem, DbError>
  readonly updateItem: (id: string, patch: Partial<MenuItem>) => Effect.Effect<MenuItem, NotFoundError | DbError>
  readonly insertOrder: (order: NewOrder, lines: NewOrderLine[]) => Effect.Effect<void, DbError>
  readonly updateOrderStatus: (id: string, status: string) => Effect.Effect<void, DbError>
  /**
   * Apply a status transition with optimistic concurrency. Bumps `stateVersion`
   * atomically and rejects a stale `expectedVersion` so two actors can't both
   * advance the same order. Returns the new version, or fails ConflictError.
   */
  readonly transitionOrderStatus: (
    id: string,
    targetStatus: string,
    expectedVersion: number,
  ) => Effect.Effect<number, NotFoundError | ConflictError | DbError>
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
  // ── Floor + Tables + QR ─────────────────────────────────────────────────────
  readonly listFloorPlans: () => Effect.Effect<FloorPlan[], DbError>
  readonly listDiningTables: () => Effect.Effect<DiningTable[], DbError>
  readonly getDiningTable: (id: string) => Effect.Effect<DiningTable, NotFoundError | DbError>
  readonly createDiningTable: (input: NewDiningTableInput) => Effect.Effect<DiningTable, NotFoundError | DbError>
  readonly updateDiningTable: (id: string, patch: Partial<DiningTable>) => Effect.Effect<DiningTable, NotFoundError | DbError>
  readonly listQrCodes: (tableId: string) => Effect.Effect<QrCode[], DbError>
  readonly createQrCode: (input: NewQrCodeInput) => Effect.Effect<QrCode, NotFoundError | DbError>
  readonly listTableSessions: (tableId: string) => Effect.Effect<TableSession[], DbError>
  readonly createTableSession: (input: NewTableSessionInput) => Effect.Effect<TableSession, NotFoundError | DbError>
  // ── Reservations ─────────────────────────────────────────────────────────────
  readonly listReservations: () => Effect.Effect<Reservation[], DbError>
  readonly getReservation: (id: string) => Effect.Effect<Reservation, NotFoundError | DbError>
  readonly createReservation: (input: NewReservationInput) => Effect.Effect<Reservation, DbError>
  readonly updateReservation: (id: string, patch: Partial<Reservation>) => Effect.Effect<Reservation, NotFoundError | DbError>
}

/** Input to create a dining table — id/timestamps are server-assigned. */
export interface NewDiningTableInput {
  floorId: string | null
  label: string
  seats: number
  posX: number | null
  posY: number | null
  storeId?: string | null
}

/** Input to create a QR code — the token/url are generated server-side. */
export interface NewQrCodeInput {
  tableId: string | null
}

/** Input to open a table session — id/timestamps are server-assigned. */
export interface NewTableSessionInput {
  tableId: string
}

/** Input to create a category — id/timestamps are server-assigned. */
export interface NewCategoryInput {
  name: string
  displayName: string
  displayNameLocal?: string
  subtitle?: string
  sortOrder: number
}

/** Input to create a menu item — id/timestamps/store are server-assigned. */
export interface NewMenuItemInput {
  name: string
  description?: string
  price: number
  categoryId: string
  dietaryTags?: string[]
  optionGroups?: unknown
  department?: string
}

/** Input to create a reservation — id/timestamps are server-assigned. */
export interface NewReservationInput {
  guestName: string
  phone: string
  email?: string
  partySize: number
  date: string
  timeSlot: string
  endTime?: string
  specialRequests?: string
  storeId?: string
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
    // Narrow T | undefined → T, failing NotFoundError when the row is absent. The
    // pipeable flatMap doesn't strip the undefined from the inferred success type,
    // so we cast to the declared return type (the runtime narrowing is correct).
    Effect.flatMap(row => (row ? Effect.succeed<T>(row) : Effect.fail(new NotFoundError({ entity, id })))),
  ) as Effect.Effect<T, NotFoundError | DbError>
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
  listOpenOrdersWithLines: () =>
    tryDb(async db => {
      const open = await db
        .select()
        .from(orders)
        .where(sql`${orders.status} IN ('confirmed','preparing','ready')`)
        .orderBy(asc(orders.dueAt))
      if (open.length === 0) return []
      const ids = open.map(o => o.id)
      const lines = await db
        .select()
        .from(orderLines)
        .where(inArray(orderLines.orderId, ids))
        .orderBy(asc(orderLines.sortOrder))
      const byOrder = new Map<string, OrderLine[]>()
      for (const l of lines) {
        const arr = byOrder.get(l.orderId) ?? []
        arr.push(l)
        byOrder.set(l.orderId, arr)
      }
      return open.map(o => ({ ...o, lines: byOrder.get(o.id) ?? [] }))
    }),
  getMenuItemsByIds: ids =>
    tryDb(db => {
      if (ids.length === 0) return Promise.resolve([])
      return db.select().from(menuItems).where(inArray(menuItems.id, ids))
    }),
  // ── Menu CMS ────────────────────────────────────────────────────────────────
  createCategory: input =>
    tryDb(async db => {
      const id = crypto.randomUUID()
      await db.insert(categories).values({
        id,
        name: input.name,
        displayName: input.displayName,
        displayNameLocal: input.displayNameLocal ?? null,
        subtitle: input.subtitle ?? null,
        sortOrder: input.sortOrder,
        isActive: true,
        storeId: null,
      })
      const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
      return row!
    }),
  updateCategory: (id, patch) =>
    tryFind(async db => {
      await db.update(categories).set({ ...patch }).where(eq(categories.id, id))
      const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1)
      return row
    }, 'Category', id),
  createItem: input =>
    tryDb(async db => {
      const now = Date.now()
      const id = crypto.randomUUID()
      await db.insert(menuItems).values({
        id,
        name: input.name,
        description: input.description ?? null,
        price: input.price,
        categoryId: input.categoryId,
        isAvailable: true,
        archivedAt: null,
        sortOrder: 0,
        dietaryTags: input.dietaryTags ?? null,
        optionGroups: (input.optionGroups as object | undefined) ?? null,
        department: input.department ?? 'kitchen',
        storeId: null,
        createdAt: now,
        updatedAt: now,
      })
      const [row] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1)
      return row!
    }),
  updateItem: (id, patch) =>
    tryFind(async db => {
      await db.update(menuItems).set({ ...patch, updatedAt: Date.now() }).where(eq(menuItems.id, id))
      const [row] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1)
      return row
    }, 'MenuItem', id),
  insertOrder: (order, lines) =>
    tryDb(async db => {
      await db.insert(orders).values(order)
      if (lines.length > 0) await db.insert(orderLines).values(lines)
    }),
  updateOrderStatus: (id, status) => tryDb(db => db.update(orders).set({ status }).where(eq(orders.id, id))),
  transitionOrderStatus: (id, targetStatus, expectedVersion) =>
    tryDb(async db => {
      // Atomic compare-and-swap on stateVersion: only succeeds if the row still has
      // the version the client last saw. Bumps it by one so the next actor must
      // re-read. Returns the new version.
      const updated = await db
        .update(orders)
        .set({ status: targetStatus, stateVersion: sql`${orders.stateVersion} + 1` })
        .where(and(eq(orders.id, id), eq(orders.stateVersion, expectedVersion)))
        .returning({ stateVersion: orders.stateVersion })
      if (updated.length === 0) {
        // Distinguish not-found from stale-version for a precise error.
        const [row] = await db.select().from(orders).where(eq(orders.id, id)).limit(1)
        if (!row) throw new NotFoundError({ entity: 'Order', id })
        throw new ConflictError({ message: `stale version: expected ${expectedVersion}, found ${row.stateVersion}` })
      }
      return updated[0]!.stateVersion
    }),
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
  // ── Floor + Tables + QR ─────────────────────────────────────────────────────
  listFloorPlans: () =>
    tryDb(db =>
      db.select().from(floorPlans).where(eq(floorPlans.isActive, true)).orderBy(asc(floorPlans.sortOrder)),
    ),
  listDiningTables: () =>
    tryDb(db =>
      db
        .select()
        .from(diningTables)
        .where(eq(diningTables.isActive, true))
        .orderBy(asc(diningTables.sortOrder)),
    ),
  getDiningTable: id =>
    tryFind(async db => {
      const [row] = await db.select().from(diningTables).where(eq(diningTables.id, id)).limit(1)
      return row
    }, 'DiningTable', id),
  createDiningTable: input =>
    tryDb(async db => {
      const now = Date.now()
      const id = crypto.randomUUID()
      await db.insert(diningTables).values({
        id,
        floorId: input.floorId,
        label: input.label,
        seats: input.seats,
        status: 'free',
        posX: input.posX,
        posY: input.posY,
        sortOrder: 0,
        isActive: true,
        storeId: input.storeId ?? null,
        createdAt: now,
      })
      const [row] = await db.select().from(diningTables).where(eq(diningTables.id, id)).limit(1)
      return row!
    }),
  updateDiningTable: (id, patch) =>
    tryFind(async db => {
      await db
        .update(diningTables)
        .set({ ...patch })
        .where(eq(diningTables.id, id))
      const [row] = await db.select().from(diningTables).where(eq(diningTables.id, id)).limit(1)
      return row
    }, 'DiningTable', id),
  listQrCodes: tableId =>
    tryDb(db =>
      db
        .select()
        .from(qrCodes)
        .where(eq(qrCodes.tableId, tableId))
        .orderBy(desc(qrCodes.createdAt)),
    ),
  createQrCode: input =>
    tryDb(async db => {
      const now = Date.now()
      const id = crypto.randomUUID()
      const token = crypto.randomUUID()
      await db.insert(qrCodes).values({
        id,
        tableId: input.tableId,
        token,
        url: `/menu?table=${input.tableId ?? ''}&session=${token}`,
        isActive: true,
        createdAt: now,
        rotatedAt: null,
      })
      const [row] = await db.select().from(qrCodes).where(eq(qrCodes.id, id)).limit(1)
      return row!
    }),
  listTableSessions: tableId =>
    tryDb(db =>
      db
        .select()
        .from(tableSessions)
        .where(eq(tableSessions.tableId, tableId))
        .orderBy(desc(tableSessions.openedAt)),
    ),
  createTableSession: input =>
    tryDb(async db => {
      const now = Date.now()
      const id = crypto.randomUUID()
      const token = crypto.randomUUID()
      await db.insert(tableSessions).values({
        id,
        tableId: input.tableId,
        token,
        status: 'open',
        dayKey: new Date(now).toISOString().slice(0, 10),
        openedAt: now,
        closedAt: null,
      })
      const [row] = await db.select().from(tableSessions).where(eq(tableSessions.id, id)).limit(1)
      return row!
    }),
  listReservations: () =>
    tryDb(db => db.select().from(reservations).orderBy(desc(reservations.date), desc(reservations.createdAt))),
  getReservation: id =>
    tryFind(async db => {
      const [row] = await db.select().from(reservations).where(eq(reservations.id, id)).limit(1)
      return row
    }, 'Reservation', id),
  createReservation: input =>
    tryDb(async db => {
      const now = Date.now()
      const id = crypto.randomUUID()
      await db.insert(reservations).values({
        id,
        reservationType: 'table',
        guestName: input.guestName,
        phone: input.phone,
        email: input.email ?? null,
        partySize: input.partySize,
        date: input.date,
        timeSlot: input.timeSlot,
        endTime: input.endTime ?? null,
        eventType: null,
        specialRequests: input.specialRequests ?? null,
        status: 'pending',
        tableId: null,
        storeId: input.storeId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      const [row] = await db.select().from(reservations).where(eq(reservations.id, id)).limit(1)
      return row!
    }),
  updateReservation: (id, patch) =>
    tryFind(async db => {
      await db
        .update(reservations)
        .set({ ...patch, updatedAt: Date.now() })
        .where(eq(reservations.id, id))
      const [row] = await db.select().from(reservations).where(eq(reservations.id, id)).limit(1)
      return row
    }, 'Reservation', id),
}

export const DatabaseLive: Layer.Layer<Database> = Layer.succeed(Database, databaseLive)
