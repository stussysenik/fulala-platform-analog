/**
 * Client-side ordering types. The literal unions (OrderType, Fulfilment, …) are
 * imported from @fulala/domain so the client can't drift from the schema. The
 * view shapes (OrderView, …) mirror the API's wire contract (apps/api orders.types)
 * — they live here, not in the domain, because they're a wire format.
 *
 * Money rule, repeated because it's load-bearing: the client sends only item ids
 * + quantities. Every price/tax/total is computed server-side. The unitPrice on
 * a CartLine is snapshotted from the menu at add time purely for *display*; the
 * authoritative money lives in the OrderView the server returns.
 */

import type {
  OrderType,
  Fulfilment,
  OrderSource,
  OrderStatus,
  Category,
  MenuItem,
} from '@fulala/domain'

export type {
  OrderType,
  Fulfilment,
  OrderSource,
  OrderStatus,
  Category,
  MenuItem,
}

/** A menu category plus its items, as the menu API serves it. */
export interface MenuCategoryView {
  category: Category
  items: MenuItem[]
}

/** Option selections keyed by group key — mirrors OrderLineInputDTO.options. */
export type LineOptions = Record<string, string[]>

/** A line in the client cart. unitPrice is display-only (from the menu). */
export interface CartLine {
  menuItemId: string
  name: string
  /** Unit price in Cents, from the menu — display only, never sent as money. */
  unitPrice: number
  quantity: number
  options?: LineOptions
  note?: string
}

/** A line as the API serves it — money is server-computed + snapshotted. */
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

/** An order as the API serves it — money is authoritative, never client-supplied. */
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

/** The order-type options a guest can pick, with labels for the UI. */
export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  dine_in: 'Dine in',
  preorder: 'Pre-order',
  delivery: 'Delivery',
  retail: 'Takeaway',
}

export const FULFILMENT_LABELS: Record<Fulfilment, string> = {
  eat_in: 'Eat in',
  takeaway: 'Take away',
}

/** Lifecycle status labels for the tracker. */
export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Received',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  collected: 'Collected',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** Ordered lifecycle for the tracker progress bar (terminal states last). */
export const STATUS_FLOW: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'served',
  'collected',
  'completed',
]
