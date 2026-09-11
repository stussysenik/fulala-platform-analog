/**
 * Drizzle schema — PostgreSQL port of the Nuxt (SQLite/Turso) schema.
 *
 * Faithful port: every table and column is preserved, only the column *kinds*
 * change to their Postgres equivalents (boolean, jsonb, real/doublePrecision,
 * bigint for epoch-ms timestamps). Money columns are integer Cents throughout.
 *
 * The domain layer (@fulala/domain) owns the transitions, pricing, and ledger;
 * this schema is the persistence shape those pure functions fold into.
 */

import {
  pgTable,
  text,
  integer,
  boolean,
  jsonb,
  uniqueIndex,
  index,
  bigint,
  doublePrecision,
} from 'drizzle-orm/pg-core'

// ── Timestamps ──────────────────────────────────────────────────────────────
// Epoch milliseconds, mirroring the source integer timestamps. bigint avoids
// the 2038 limit of a 32-bit integer and keeps `Date.now()` values intact.

const epochMs = (name: string) => bigint(name, { mode: 'number' })

// ── Core ──────────────────────────────────────────────────────────────────

export const stores = pgTable('stores', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  address: text('address'),
  phone: text('phone'),
  timezone: text('timezone').notNull().default('Europe/Prague'),
  currency: text('currency').notNull().default('CZK'),
  isActive: boolean('is_active').notNull().default(true),
  settings: jsonb('settings').notNull().default({}),
  createdAt: epochMs('created_at').notNull(),
  updatedAt: epochMs('updated_at').notNull(),
})

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

// ── Membership ────────────────────────────────────────────────────────────

export const members = pgTable(
  'members',
  {
    id: text('id').primaryKey(),
    cardUid: text('card_uid').notNull().unique(),
    storeId: text('store_id').references(() => stores.id),
    name: text('name'),
    email: text('email'),
    phone: text('phone'),
    avatarEmoji: text('avatar_emoji').default('🥟'),
    points: integer('points').notNull().default(0),
    lifetimePoints: integer('lifetime_points').notNull().default(0),
    tier: text('tier').notNull().default('dough'),
    visits: integer('visits').notNull().default(0),
    streak: integer('streak').notNull().default(0),
    lastVisit: epochMs('last_visit'),
    achievements: jsonb('achievements').notNull().default([]),
    preferences: jsonb('preferences').notNull().default({}),
    paymentMethodId: text('payment_method_id'),
    nfcToken: text('nfc_token'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: epochMs('created_at').notNull(),
    updatedAt: epochMs('updated_at').notNull(),
  },
  t => [index('idx_members_card').on(t.cardUid), index('idx_members_store').on(t.storeId)],
)

export const memberTransactions = pgTable(
  'member_transactions',
  {
    id: text('id').primaryKey(),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id),
    storeId: text('store_id').references(() => stores.id),
    type: text('type').notNull(),
    pointsDelta: integer('points_delta').notNull().default(0),
    amount: integer('amount'),
    orderId: text('order_id'),
    description: text('description'),
    actor: text('actor').notNull(),
    at: epochMs('at').notNull(),
  },
  t => [index('idx_tx_member').on(t.memberId), index('idx_tx_at').on(t.at)],
)

export const achievements = pgTable('achievements', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  icon: text('icon').notNull(),
  category: text('category').notNull().default('ordering'),
  threshold: integer('threshold').notNull(),
  metric: text('metric').notNull(),
  pointsReward: integer('points_reward').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
})

// ── Menu ──────────────────────────────────────────────────────────────────

export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  displayName: text('display_name').notNull(),
  displayNameLocal: text('display_name_local'),
  subtitle: text('subtitle'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  storeId: text('store_id').references(() => stores.id),
})

export const menuItems = pgTable(
  'menu_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description'),
    price: integer('price').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    isAvailable: boolean('is_available').notNull().default(true),
    archivedAt: epochMs('archived_at'),
    sortOrder: integer('sort_order').notNull().default(0),
    imageUrl: text('image_url'),
    allergens: jsonb('allergens'),
    nameLocal: text('name_local'),
    nameChinese: text('name_chinese'),
    nameGerman: text('name_german'),
    signatureEmoji: text('signature_emoji'),
    quantity: text('quantity'),
    isSweet: boolean('is_sweet'),
    isFeatured: boolean('is_featured'),
    isGlutenFree: boolean('is_gluten_free'),
    portionGrams: integer('portion_grams'),
    servingSize: text('serving_size'),
    priceTiers: jsonb('price_tiers'),
    itemCode: text('item_code'),
    optionGroups: jsonb('option_groups'),
    dietaryTags: jsonb('dietary_tags'),
    department: text('department'),
    variants: jsonb('variants'),
    /** Per-item override of the VAT rate, in basis points (e.g. 1200 = 12%). Null = use the config default. */
    vatRateOverride: integer('vat_rate_override'),
    storeId: text('store_id').references(() => stores.id),
    createdAt: epochMs('created_at').notNull(),
    updatedAt: epochMs('updated_at').notNull(),
  },
  t => [
    index('idx_menu_category').on(t.categoryId),
    index('idx_menu_available').on(t.isAvailable, t.archivedAt),
  ],
)

// ── Orders ────────────────────────────────────────────────────────────────

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orderType: text('order_type').notNull(),
    fulfilment: text('fulfilment'),
    status: text('status').notNull().default('pending'),
    channel: text('channel').notNull().default('main'),
    tableToken: text('table_token'),
    tableSessionId: text('table_session_id').references(() => tableSessions.id),
    dayKey: text('day_key'),
    dailyNumber: integer('daily_number'),
    customerName: text('customer_name'),
    customerPhone: text('customer_phone'),
    deliveryAddress: text('delivery_address'),
    fulfilAt: epochMs('fulfil_at'),
    subtotal: integer('subtotal').notNull().default(0),
    tax: integer('tax').notNull().default(0),
    total: integer('total').notNull().default(0),
    note: text('note'),
    createdBy: text('created_by').notNull(),
    createdAt: epochMs('created_at').notNull(),
    dueAt: epochMs('due_at').notNull(),
    storeId: text('store_id').references(() => stores.id),
    /**
     * Optimistic-concurrency token — bumped on every applied transition. The client
     * sends its last-seen version with each mutation; a stale version is rejected
     * so two actors can't both advance the same order (drift reconciliation).
     */
    stateVersion: integer('state_version').notNull().default(0),
  },
  t => [
    index('idx_orders_status').on(t.status),
    index('idx_orders_due').on(t.dueAt),
    index('idx_orders_session').on(t.tableSessionId),
    index('idx_orders_day').on(t.dayKey, t.dailyNumber),
    index('idx_orders_type_due').on(t.orderType, t.dueAt),
  ],
)

export const orderLines = pgTable('order_lines', {
  id: text('id').primaryKey(),
  orderId: text('order_id')
    .notNull()
    .references(() => orders.id),
  menuItemId: text('menu_item_id').notNull(),
  name: text('name').notNull(),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
  options: jsonb('options').notNull().default([]),
  note: text('note'),
  sortOrder: integer('sort_order').notNull().default(0),
  department: text('department').notNull().default('kitchen'),
  /** Snapshotted VAT rate in basis points for this line (e.g. 1200 = 12%). */
  vatRate: integer('vat_rate').notNull().default(1200),
  /** Pre-tax line total in Cents (= unitPrice * quantity, since VAT is inclusive this is derived). */
  lineSubtotal: integer('line_subtotal').notNull().default(0),
  /** VAT amount for this line in Cents. */
  lineTax: integer('line_tax').notNull().default(0),
  /** Inclusive line total in Cents (= lineSubtotal + lineTax). */
  lineTotal: integer('line_total').notNull().default(0),
})

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  orderId: text('order_id')
    .notNull()
    .references(() => orders.id),
  tender: text('tender').notNull(),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('pending'),
  externalRef: text('external_ref'),
  createdAt: epochMs('created_at').notNull(),
})

export const orderLedger = pgTable(
  'order_ledger',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id),
    type: text('type').notNull(),
    status: text('status'),
    tender: text('tender'),
    amount: integer('amount'),
    note: text('note'),
    actor: text('actor').notNull(),
    at: epochMs('at').notNull(),
    prevHash: text('prev_hash').notNull(),
    hash: text('hash').notNull(),
  },
  t => [index('idx_ledger_order').on(t.orderId)],
)

export const ledgerHead = pgTable('ledger_head', {
  orderId: text('order_id')
    .primaryKey()
    .references(() => orders.id),
  hash: text('hash').notNull(),
  updatedAt: epochMs('updated_at').notNull(),
})

export const orderCounters = pgTable(
  'order_counters',
  {
    id: text('id').primaryKey(),
    dayKey: text('day_key').notNull(),
    channel: text('channel').notNull().default('main'),
    counter: integer('counter').notNull().default(0),
  },
  t => [uniqueIndex('idx_counter_day_channel').on(t.dayKey, t.channel)],
)

export const printJobs = pgTable(
  'print_jobs',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id').references(() => orders.id),
    jobType: text('job_type').notNull().default('receipt'),
    status: text('status').notNull().default('pending'),
    payload: text('payload'),
    attempts: integer('attempts').notNull().default(0),
    createdAt: epochMs('created_at').notNull(),
    completedAt: epochMs('completed_at'),
  },
  t => [
    index('idx_print_status').on(t.status, t.createdAt),
    index('idx_print_order').on(t.orderId),
  ],
)

// ── Game ──────────────────────────────────────────────────────────────────

export const gameProfiles = pgTable('game_profiles', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  xp: integer('xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  streak: integer('streak').notNull().default(0),
  ordersPlaced: integer('orders_placed').notNull().default(0),
  achievements: jsonb('achievements').notNull().default([]),
  createdAt: epochMs('created_at').notNull(),
  updatedAt: epochMs('updated_at').notNull(),
})

// ── Auth ──────────────────────────────────────────────────────────────────

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('waiter'),
    isActive: boolean('is_active').notNull().default(true),
    storeId: text('store_id').references(() => stores.id),
    createdAt: epochMs('created_at').notNull(),
    updatedAt: epochMs('updated_at').notNull(),
  },
  t => [index('idx_users_email').on(t.email), index('idx_users_role').on(t.role, t.isActive)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    token: text('token').notNull().unique(),
    expiresAt: epochMs('expires_at').notNull(),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [
    index('idx_sessions_token').on(t.token),
    index('idx_sessions_user').on(t.userId),
    index('idx_sessions_expires').on(t.expiresAt),
  ],
)

export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: text('id').primaryKey(),
    email: text('email'),
    ip: text('ip'),
    success: boolean('success').notNull().default(false),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [index('idx_login_email').on(t.email, t.createdAt)],
)

// ── Floor + Tables + QR ───────────────────────────────────────────────────

export const floorPlans = pgTable(
  'floor_plans',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    level: text('level'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    storeId: text('store_id').references(() => stores.id),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [index('idx_floor_active').on(t.isActive)],
)

export const diningTables = pgTable(
  'dining_tables',
  {
    id: text('id').primaryKey(),
    floorId: text('floor_id').references(() => floorPlans.id),
    label: text('label').notNull(),
    seats: integer('seats').notNull().default(2),
    status: text('status').notNull().default('free'),
    posX: doublePrecision('pos_x'),
    posY: doublePrecision('pos_y'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    storeId: text('store_id').references(() => stores.id),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [
    index('idx_tables_floor').on(t.floorId, t.label),
    index('idx_tables_status').on(t.status),
    index('idx_tables_active').on(t.isActive),
  ],
)

export const qrCodes = pgTable(
  'qr_codes',
  {
    id: text('id').primaryKey(),
    tableId: text('table_id').references(() => diningTables.id),
    token: text('token').notNull().unique(),
    url: text('url'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: epochMs('created_at').notNull(),
    rotatedAt: epochMs('rotated_at'),
  },
  t => [index('idx_qr_token').on(t.token), index('idx_qr_table').on(t.tableId, t.isActive)],
)

export const tableSessions = pgTable(
  'table_sessions',
  {
    id: text('id').primaryKey(),
    tableId: text('table_id').references(() => diningTables.id),
    token: text('token').notNull().unique(),
    status: text('status').notNull().default('open'),
    dayKey: text('day_key'),
    openedAt: epochMs('opened_at').notNull(),
    closedAt: epochMs('closed_at'),
  },
  t => [
    index('idx_tbsession_table').on(t.tableId, t.status),
    index('idx_tbsession_day').on(t.dayKey),
  ],
)

// ── Menu Audit ────────────────────────────────────────────────────────────

export const menuAudit = pgTable(
  'menu_audit',
  {
    id: text('id').primaryKey(),
    at: epochMs('at').notNull(),
    actorId: text('actor_id').notNull(),
    actorRole: text('actor_role').notNull(),
    actorName: text('actor_name'),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    action: text('action').notNull(),
    beforeJson: text('before_json'),
    afterJson: text('after_json'),
    prevHash: text('prev_hash').notNull(),
    hash: text('hash').notNull(),
  },
  t => [
    index('idx_menu_audit_entity').on(t.entityType, t.entityId),
    index('idx_menu_audit_actor').on(t.actorId),
    index('idx_menu_audit_at').on(t.at),
  ],
)

export const menuAuditHead = pgTable('menu_audit_head', {
  singleton: integer('singleton').primaryKey(),
  hash: text('hash').notNull(),
  updatedAt: epochMs('updated_at').notNull(),
})

// ── Reservations ──────────────────────────────────────────────────────────

export const reservations = pgTable(
  'reservations',
  {
    id: text('id').primaryKey(),
    reservationType: text('reservation_type').notNull().default('table'),
    guestName: text('guest_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    partySize: integer('party_size').notNull().default(2),
    date: text('date').notNull(),
    timeSlot: text('time_slot').notNull(),
    endTime: text('end_time'),
    eventType: text('event_type'),
    specialRequests: text('special_requests'),
    status: text('status').notNull().default('pending'),
    tableId: text('table_id'),
    storeId: text('store_id').references(() => stores.id),
    createdAt: epochMs('created_at').notNull(),
    updatedAt: epochMs('updated_at').notNull(),
  },
  t => [index('idx_res_date').on(t.date, t.status), index('idx_res_phone').on(t.phone)],
)

// ── Gallery ───────────────────────────────────────────────────────────────

export const galleryImages = pgTable(
  'gallery_images',
  {
    id: text('id').primaryKey(),
    title: text('title'),
    category: text('category').notNull().default('food'),
    url: text('url').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [index('idx_gallery_cat').on(t.category)],
)

// ── TV Display ────────────────────────────────────────────────────────────

export const tvScreens = pgTable('tv_screens', {
  slug: text('slug').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  defaultCategory: text('default_category'),
  isTvScreen: boolean('is_tv_screen').notNull().default(true),
  archived: boolean('archived').notNull().default(false),
  season: text('season'),
  storeId: text('store_id').references(() => stores.id),
  createdAt: epochMs('created_at').notNull(),
})

export const displaySections = pgTable(
  'display_sections',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    config: jsonb('config').notNull().default({}),
  },
  t => [index('idx_disp_sections_slug').on(t.slug, t.sortOrder)],
)

export const canvasDocs = pgTable('canvas_docs', {
  slug: text('slug').primaryKey(),
  doc: text('doc').notNull(),
  published: boolean('published').notNull().default(false),
  updatedAt: epochMs('updated_at').notNull(),
  storeId: text('store_id').references(() => stores.id),
})

// ── Events & Catering ─────────────────────────────────────────────────────

export const eventPackages = pgTable('event_packages', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  minGuests: integer('min_guests').notNull().default(10),
  maxGuests: integer('max_guests').notNull().default(50),
  pricePerPerson: integer('price_per_person').notNull().default(0),
  depositRequired: integer('deposit_required').notNull().default(0),
  includedItems: jsonb('included_items').notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: epochMs('created_at').notNull(),
})

export const cateringMenus = pgTable('catering_menus', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  minOrderAmount: integer('min_order_amount').notNull().default(0),
  deliveryRadius: integer('delivery_radius'),
  items: jsonb('items').notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: epochMs('created_at').notNull(),
})

export const schoolMeals = pgTable(
  'school_meals',
  {
    id: text('id').primaryKey(),
    weekNumber: integer('week_number').notNull(),
    year: integer('year').notNull(),
    dayOfWeek: text('day_of_week').notNull(),
    items: jsonb('items').notNull().default([]),
    pricePerMeal: integer('price_per_meal').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [index('idx_school_meals_week').on(t.year, t.weekNumber)],
)

// ── Layouts ───────────────────────────────────────────────────────────────

export const layouts = pgTable(
  'layouts',
  {
    id: text('id').primaryKey(),
    pageType: text('page_type').notNull().default('display'),
    layoutType: text('layout_type').notNull().default('standard-list'),
    config: jsonb('config').notNull().default({}),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: epochMs('created_at').notNull(),
  },
  t => [index('idx_layouts_page_type').on(t.pageType)],
)

// ── Type exports ──────────────────────────────────────────────────────────

export type Store = typeof stores.$inferSelect
export type NewStore = typeof stores.$inferInsert
export type Member = typeof members.$inferSelect
export type NewMember = typeof members.$inferInsert
export type Category = typeof categories.$inferSelect
export type NewCategory = typeof categories.$inferInsert
export type MenuItem = typeof menuItems.$inferSelect
export type NewMenuItem = typeof menuItems.$inferInsert
export type Order = typeof orders.$inferSelect
export type NewOrder = typeof orders.$inferInsert
export type OrderLine = typeof orderLines.$inferSelect
export type NewOrderLine = typeof orderLines.$inferInsert
export type Payment = typeof payments.$inferSelect
export type NewPayment = typeof payments.$inferInsert
export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Session = typeof sessions.$inferSelect
export type NewSession = typeof sessions.$inferInsert
export type Reservation = typeof reservations.$inferSelect
export type NewReservation = typeof reservations.$inferInsert
export type Layout = typeof layouts.$inferSelect
export type NewLayout = typeof layouts.$inferInsert
export type FloorPlan = typeof floorPlans.$inferSelect
export type NewFloorPlan = typeof floorPlans.$inferInsert
export type DiningTable = typeof diningTables.$inferSelect
export type NewDiningTable = typeof diningTables.$inferInsert
export type QrCode = typeof qrCodes.$inferSelect
export type NewQrCode = typeof qrCodes.$inferInsert
export type TableSession = typeof tableSessions.$inferSelect
export type NewTableSession = typeof tableSessions.$inferInsert
