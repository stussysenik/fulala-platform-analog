/**
 * Orders service — the authoritative order lifecycle, expressed as Effect.ts flows.
 *
 * Money is load-bearing and **server-authoritative**: the client sends item ids and
 * quantities only; this service resolves the menu, computes every price/tax/total
 * via `priceOrder`, and snapshots them onto the order + lines. A client-supplied
 * amount is never trusted or stored.
 *
 * Every mutation appends to the hash-chained ledger and bumps `stateVersion` (OCC),
 * so the realtime layer can broadcast a verifiable, ordered history.
 */

import { Injectable, Inject, Logger } from '@nestjs/common'
import { Effect } from 'effect'
import {
  priceOrder,
  assertAvailable,
  assertQuantity,
  assertBasket,
  assertTransition,
  allowedTransitions,
  type PricedLine,
  type TransitionActor,
} from '@fulala/domain'
import { appendEvent, GENESIS_HASH } from '@fulala/domain'
import type { MenuItem as DomainMenuItem, OrderLineInput, OrderStatus, OrderChannel } from '@fulala/domain'
import { Database, DATA_TOKEN } from '../db/database.js'
import { DbError, ConflictError, ValidationError } from '../db/errors.js'
import { OrdersRealtime } from './orders-realtime.service.js'
import type { NewOrder, NewOrderLine, MenuItem } from '../db/schema.js'
import {
  type CreateOrderDTO,
  type TransitionDTO,
  type OrderView,
  type OrderLineView,
  type OrderActor,
  type AllowedTransitionView,
} from './orders.types.js'

/** How long an ASAP order is promised to take (ms). */
const LEAD_MS = 25 * 60_000

/**
 * Map a Drizzle `MenuItem` row (nullable columns) to the domain `MenuItem`
 * (optional fields). This is the boundary between the DB shape and the pure
 * domain — the only place the null/optional mismatch is reconciled.
 */
function toDomainItem(item: MenuItem): DomainMenuItem {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? undefined,
    price: item.price,
    categoryId: item.categoryId,
    isAvailable: item.isAvailable,
    archivedAt: item.archivedAt ?? undefined,
    sortOrder: item.sortOrder,
    imageUrl: item.imageUrl ?? undefined,
    allergens: (item.allergens as DomainMenuItem['allergens']) ?? undefined,
    nameLocal: item.nameLocal ?? undefined,
    nameChinese: item.nameChinese ?? undefined,
    nameGerman: item.nameGerman ?? undefined,
    signatureEmoji: item.signatureEmoji ?? undefined,
    quantity: item.quantity ?? undefined,
    isSweet: item.isSweet ?? undefined,
    isFeatured: item.isFeatured ?? undefined,
    isGlutenFree: item.isGlutenFree ?? undefined,
    portionGrams: item.portionGrams ?? undefined,
    servingSize: item.servingSize ?? undefined,
    priceTiers: (item.priceTiers as DomainMenuItem['priceTiers']) ?? undefined,
    itemCode: item.itemCode ?? undefined,
    optionGroups: (item.optionGroups as DomainMenuItem['optionGroups']) ?? undefined,
    dietaryTags: (item.dietaryTags as DomainMenuItem['dietaryTags']) ?? undefined,
    department: (item.department as DomainMenuItem['department']) ?? undefined,
    variants: (item.variants as DomainMenuItem['variants']) ?? undefined,
    vatRateOverride: item.vatRateOverride ?? undefined,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name)

  constructor(
    @Inject(DATA_TOKEN) private readonly database: Database,
    private readonly realtime: OrdersRealtime,
  ) {}

  /** Create an order. Server computes all money from the menu. */
  async createOrder(dto: CreateOrderDTO, actor: OrderActor): Promise<OrderView> {
    const program = Effect.gen(this, function* () {
      const now = Date.now()
      const channel = channelFor(dto)

      // 1. Resolve the menu + validate every line (availability, quantity).
      const ids = dto.lines.map(l => l.menuItemId)
      const dbItems = yield* this.database.getMenuItemsByIds(ids)
      const items = dbItems.map(toDomainItem)
      const byId = new Map(items.map(i => [i.id, i]))
      for (const line of dto.lines) {
        assertQuantity(line.quantity)
        assertAvailable(byId, line.menuItemId)
      }

      // 2. Server-authoritative pricing — client amounts are never used.
      const inputs: OrderLineInput[] = dto.lines.map((l, i) => {
        const item = byId.get(l.menuItemId)!
        return {
          menuItemId: l.menuItemId,
          name: item.name,
          // unitPrice is a placeholder; priceOrder computes line money from the menu.
          unitPrice: item.price,
          quantity: l.quantity,
          options: (l.options
            ? Object.entries(l.options).map(([groupKey, value]) => ({ groupKey, value: value[0] ?? '' }))
            : []) as OrderLineInput['options'],
          note: l.note,
          department: item.department ?? 'kitchen',
          vatRate: item.vatRateOverride ?? 1200,
          sortOrder: i,
        } as unknown as OrderLineInput
      })
      const { priced, totals } = priceOrder(byId, inputs)
      assertBasket(inputs, totals.total)

      // 3. Build the order + snapshot money onto each line.
      const orderId = crypto.randomUUID()
      const dueAt = dto.fulfilAt ?? now + LEAD_MS
      const order: NewOrder = {
        id: orderId,
        orderType: dto.orderType,
        fulfilment: dto.fulfilment ?? null,
        status: initialStatusFor(channel),
        channel,
        tableToken: null,
        tableSessionId: dto.sessionId ?? null,
        dayKey: dayKey(now),
        dailyNumber: null,
        customerName: dto.customerName ?? null,
        customerPhone: dto.customerPhone ?? null,
        deliveryAddress: dto.deliveryAddress ?? null,
        fulfilAt: dto.fulfilAt ?? null,
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        note: dto.note ?? null,
        createdBy: actor.id,
        createdAt: now,
        dueAt,
        storeId: null,
        stateVersion: 0,
      }
      const lines: NewOrderLine[] = dto.lines.map((l, i) => {
        const item = byId.get(l.menuItemId)!
        const p: PricedLine = priced[i]!
        return {
          id: crypto.randomUUID(),
          orderId,
          menuItemId: l.menuItemId,
          name: item.name,
          unitPrice: item.price,
          quantity: l.quantity,
          options: l.options ? JSON.stringify(l.options) : [],
          note: l.note ?? null,
          sortOrder: i,
          department: item.department ?? 'kitchen',
          vatRate: item.vatRateOverride ?? 1200,
          lineSubtotal: p.lineSubtotal,
          lineTax: p.lineTax,
          lineTotal: p.lineTotal,
        }
      })

      yield* this.database.insertOrder(order, lines)

      // 4. Append the genesis ledger event (order_created).
      const event = yield* Effect.tryPromise({
        try: () =>
          appendEvent({
            orderId,
            type: 'order_created',
            status: order.status as OrderStatus,
            actor: actor.role,
            at: now,
            prevHash: GENESIS_HASH,
            amount: totals.total,
            note: dto.note,
          }),
        catch: cause => new DbError({ message: `ledger append failed: ${String(cause)}`, cause }),
      })
      yield* this.database.appendLedger({
        id: event.id,
        orderId,
        type: event.type,
        status: event.status ?? null,
        tender: null,
        amount: event.amount ?? null,
        note: event.note ?? null,
        actor: event.actor,
        at: event.at,
        prevHash: event.prevHash,
        hash: event.hash,
      })
      yield* this.database.setLedgerHead(orderId, event.hash)

      const stored = yield* this.database.getOrder(orderId)
      return toOrderView({ ...stored, payments: stored.payments ?? [] })
    })

    return Effect.runPromise(program)
      .then((order: OrderView) => {
        // Broadcast AFTER the transactional work succeeds, so subscribers never
        // see an order that didn't fully persist.
        this.realtime.broadcast('order.created', { order })
        return order
      })
      .catch((err: unknown) => {
        if (err instanceof ValidationError) throw err
        if (err instanceof DbError) {
          this.logger.error(`createOrder failed: ${err.message}`)
          throw err
        }
        this.logger.error(`createOrder failed: ${String(err)}`)
        throw err
      })
  }

  /** Fetch one order with lines + payments. */
  async getOrder(id: string): Promise<OrderView> {
    const program = Effect.gen(this, function* () {
      const row = yield* this.database.getOrder(id)
      return toOrderView({ ...row, payments: row.payments ?? [] })
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`getOrder failed: ${String(err)}`)
      throw err
    })
  }

  /** Open orders with lines — the KDS board. */
  async listOpen(): Promise<OrderView[]> {
    const program = Effect.gen(this, function* () {
      const rows = yield* this.database.listOpenOrdersWithLines()
      return rows.map(r => toOrderView({ ...r, payments: [] }))
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`listOpen failed: ${String(err)}`)
      throw err
    })
  }

  /**
   * Advance an order's lifecycle. Guards the transition (role + channel), enforces
   * OCC via expectedVersion, appends a `status_changed` ledger event, and returns
   * the updated order.
   */
  async transition(id: string, dto: TransitionDTO, actor: OrderActor): Promise<OrderView> {
    const program = Effect.gen(this, function* () {
      const before = yield* this.database.getOrder(id)
      // The single guard: role + channel + current status must allow this move.
      // This route is staff-gated (@RequireRole('order:advance')), so actor.role is
      // always a staff Role here; cast to the domain's TransitionActor for the call.
      assertTransition(
        before.status as OrderStatus,
        dto.target,
        before.channel as OrderChannel,
        actor.role as TransitionActor,
      )

      const newVersion = yield* this.database.transitionOrderStatus(id, dto.target, dto.expectedVersion)
      void newVersion

      const now = Date.now()
      const prevHash = yield* this.database.getLedgerHead(id)
      const event = yield* Effect.tryPromise({
        try: () =>
          appendEvent({
            orderId: id,
            type: 'status_changed',
            status: dto.target,
            actor: actor.role,
            at: now,
            prevHash,
            note: dto.reason,
          }),
        catch: cause => new DbError({ message: `ledger append failed: ${String(cause)}`, cause }),
      })
      yield* this.database.appendLedger({
        id: event.id,
        orderId: id,
        type: event.type,
        status: event.status ?? null,
        tender: null,
        amount: null,
        note: event.note ?? null,
        actor: event.actor,
        at: event.at,
        prevHash: event.prevHash,
        hash: event.hash,
      })
      yield* this.database.setLedgerHead(id, event.hash)

      const stored = yield* this.database.getOrder(id)
      return toOrderView({ ...stored, payments: stored.payments ?? [] })
    })

    return Effect.runPromise(program)
      .then((order: OrderView) => {
        this.realtime.broadcast('order.transitioned', { order })
        return order
      })
      .catch((err: unknown) => {
        if (err instanceof ValidationError || err instanceof ConflictError) throw err
        this.logger.error(`transition failed: ${String(err)}`)
        throw err
      })
  }

  /** The lifecycle moves this actor may make from the order's current status. */
  async allowedTransitions(id: string, actor: OrderActor): Promise<AllowedTransitionView[]> {
    const program = Effect.gen(this, function* () {
      const order = yield* this.database.getOrder(id)
      const transitions = allowedTransitions(
        order.status as OrderStatus,
        order.channel as OrderChannel,
        actor.role as TransitionActor,
      )
      return transitions.map(t => ({ to: t.to, label: t.label, effect: t.effect ?? 'none' }))
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`allowedTransitions failed: ${String(err)}`)
      throw err
    })
  }
}

/** Map a create-DTO to the lifecycle channel that governs its entry status. */
function channelFor(dto: CreateOrderDTO): OrderChannel {
  if (dto.source === 'qr') return 'qr'
  switch (dto.orderType) {
    case 'preorder':
      return 'preorder'
    case 'delivery':
      return 'delivery'
    case 'retail':
      return 'retail'
    case 'dine_in':
      return 'walkin'
  }
}

/** The entry status for a channel (qr → pending, everything else → confirmed). */
function initialStatusFor(channel: OrderChannel): 'pending' | 'confirmed' {
  return channel === 'qr' ? 'pending' : 'confirmed'
}

/** Local day key (YYYY-MM-DD) for ordering/grouping. */
function dayKey(ts: number): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Re-export the view-mapping helper so the controller/gateway share one mapper.
export function toOrderView(
  row: {
    id: string
    orderType: string
    fulfilment: string | null
    status: string
    channel: string
    tableToken: string | null
    tableSessionId: string | null
    dayKey: string | null
    dailyNumber: number | null
    customerName: string | null
    customerPhone: string | null
    deliveryAddress: string | null
    fulfilAt: number | null
    subtotal: number
    tax: number
    total: number
    note: string | null
    createdBy: string
    createdAt: number
    dueAt: number
    storeId: string | null
    stateVersion: number
    lines: Array<{
      id: string
      orderId: string
      menuItemId: string
      name: string
      unitPrice: number
      quantity: number
      options: unknown
      note: string | null
      sortOrder: number
      department: string
      vatRate: number
      lineSubtotal: number
      lineTax: number
      lineTotal: number
    }>
    payments: Array<{
      id: string
      tender: string
      amount: number
      status: string
      externalRef: string | null
      createdAt: number
    }>
  },
): OrderView {
  return {
    id: row.id,
    orderType: row.orderType as OrderView['orderType'],
    fulfilment: row.fulfilment as OrderView['fulfilment'],
    status: row.status as OrderView['status'],
    channel: row.channel,
    tableToken: row.tableToken,
    tableSessionId: row.tableSessionId,
    dayKey: row.dayKey,
    dailyNumber: row.dailyNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    deliveryAddress: row.deliveryAddress,
    fulfilAt: row.fulfilAt,
    subtotal: row.subtotal,
    tax: row.tax,
    total: row.total,
    note: row.note,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    dueAt: row.dueAt,
    storeId: row.storeId,
    stateVersion: row.stateVersion,
    lines: row.lines.map(
      (l): OrderLineView => ({
        id: l.id,
        orderId: l.orderId,
        menuItemId: l.menuItemId,
        name: l.name,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        options: l.options,
        note: l.note,
        sortOrder: l.sortOrder,
        department: l.department,
        vatRate: l.vatRate,
        lineSubtotal: l.lineSubtotal,
        lineTax: l.lineTax,
        lineTotal: l.lineTotal,
      }),
    ),
    payments: row.payments.map(p => ({ ...p })),
  }
}
