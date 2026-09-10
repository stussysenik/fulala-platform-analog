/**
 * Orders wire contracts — what the HTTP + Socket.io surfaces accept and return.
 *
 * The cardinal rule of money: the client sends **item ids and quantities only**.
 * Every price, tax, and total is computed server-side from the menu at that instant
 * (see `priceOrder` in @fulala/domain). A client-supplied amount is never trusted
 * or stored. These DTOs deliberately have no amount fields.
 */

import type { OrderType, Fulfilment, OrderSource, OrderStatus, Role } from '@fulala/domain'

/** A line as the client submits it — identity + quantity, no money. */
export interface OrderLineInputDTO {
  menuItemId: string
  quantity: number
  /** Option selections keyed by group key. */
  options?: Record<string, string[]>
  note?: string
}

/** Payload to create an order. Server computes all money from the menu. */
export interface CreateOrderDTO {
  orderType: OrderType
  fulfilment?: Fulfilment
  source: OrderSource
  tableId?: string
  sessionId?: string
  customerName?: string
  customerPhone?: string
  deliveryAddress?: string
  /** Epoch ms the guest expects fulfilment (preorder/delivery/retail). ASAP if omitted. */
  fulfilAt?: number
  lines: OrderLineInputDTO[]
  note?: string
}

/** Payload to advance an order's lifecycle. OCC guarded by `expectedVersion`. */
export interface TransitionDTO {
  /** The lifecycle status to move to. */
  target: OrderStatus
  /** The client's last-seen stateVersion — rejected if stale. */
  expectedVersion: number
  reason?: string
}

/** A line as stored + served — money is server-computed and snapshotted. */
export interface OrderLineView {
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
}

export interface PaymentView {
  id: string
  tender: string
  amount: number
  status: string
  externalRef: string | null
  createdAt: number
}

/** An order as served to clients — money is authoritative, never client-supplied. */
export interface OrderView {
  id: string
  orderType: OrderType
  fulfilment: Fulfilment | null
  status: OrderStatus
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
  lines: OrderLineView[]
  payments: PaymentView[]
}

/** A lifecycle transition the current actor is allowed to make from here. */
export interface AllowedTransitionView {
  to: OrderStatus
  label: string
  effect: string
}

/**
 * Actor identity attached to a request/socket — who is attempting the action.
 * `role` is a staff `Role` for authenticated actors, or "guest" for anonymous
 * order creation (the public QR-ordering path). The ledger records this as-is.
 */
export interface OrderActor {
  id: string
  name: string
  role: Role | "guest"
}

/** Realtime event payloads (Socket.io). */
export type OrderRealtimeEvent =
  | { type: 'order.created'; order: OrderView }
  | { type: 'order.updated'; order: OrderView }
  | { type: 'order.transitioned'; order: OrderView; from: OrderStatus; by: string }
