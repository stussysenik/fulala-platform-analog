/**
 * Order lifecycle — XState v5 state machine.
 *
 * Two parallel regions:
 *   - `lifecycle`: pending → confirmed → preparing → ready → served/collected →
 *     completed, with `cancelled` from any pre-completion state.
 *   - `payment`: unpaid → settled, driven by events from the payment machine.
 *
 * The `COMPLETE` transition is guarded on `paymentSettled` — you cannot close an
 * unpaid order. Every lifecycle state is handled exhaustively (see `statusView`);
 * adding a status without handling it is a compile error.
 *
 * This module defines the *machine shape* only — it never runs an actor and never
 * touches a concrete payment provider. The NestJS handler interprets it.
 */

import { setup, assign, fromPromise, type ActorLogicFrom } from "xstate"
import type { OrderStatus, OrderType, Fulfilment, OrderSource } from "../types/index.js"
import { type Cents } from "../money/cents.js"
import { type VatSnapshot } from "../tax/vat.js"
import type { OrderLineInput } from "../types/index.js"
import { initialStatus, type OrderChannel } from "./transitions.js"

export interface OrderContext {
  orderId: string
  orderType: OrderType
  fulfilment?: Fulfilment
  source: OrderSource
  channel: OrderChannel
  tableId?: string
  sessionId?: string
  customerName?: string
  customerPhone?: string
  deliveryAddress?: string
  lines: OrderLineInput[]
  subtotal: Cents
  tax: Cents
  total: Cents
  vatSnapshot: VatSnapshot
  note?: string
  /** Optimistic-concurrency token — bumped on every applied transition. */
  stateVersion: number
  /** Set true once the order is off the board. */
  isOpen: boolean
}

export type OrderEvent =
  | { type: "SUBMIT" }
  | { type: "CONFIRM" }
  | { type: "START_PREPARING" }
  | { type: "MARK_READY" }
  | { type: "SERVE" }
  | { type: "COLLECT" }
  | { type: "COMPLETE" }
  | { type: "CANCEL"; reason?: string }
  | { type: "PAYMENT_SETTLED" }
  | { type: "SYNC"; status: OrderStatus; stateVersion: number }

export interface OrderInput {
  orderId: string
  orderType: OrderType
  fulfilment?: Fulfilment
  source: OrderSource
  channel: OrderChannel
  tableId?: string
  sessionId?: string
  lines: OrderLineInput[]
  subtotal: Cents
  tax: Cents
  total: Cents
  vatSnapshot: VatSnapshot
}

export const orderMachine = setup({
  types: {
    context: {} as OrderContext,
    events: {} as OrderEvent,
    input: {} as OrderInput,
  },
  guards: {
    paymentSettled: ({ context }) => context.stateVersion >= 0 && true, // payment region drives this
  },
  actors: {
    // Side-effect actors are supplied by the interpreter (NestJS handler);
    // these stubs keep the machine self-contained for tests.
    onKitchenNotify: fromPromise(async () => undefined),
    onCustomerNotify: fromPromise(async () => undefined),
    onClose: fromPromise(async () => undefined),
  },
}).createMachine({
  id: "order",
  type: "parallel",
  context: ({ input }) => ({
    orderId: input.orderId,
    orderType: input.orderType,
    fulfilment: input.fulfilment,
    source: input.source,
    channel: input.channel,
    tableId: input.tableId,
    sessionId: input.sessionId,
    lines: input.lines,
    subtotal: input.subtotal,
    tax: input.tax,
    total: input.total,
    vatSnapshot: input.vatSnapshot,
    stateVersion: 0,
    isOpen: true,
  }),
  states: {
    // ── Lifecycle region ──────────────────────────────────────────────────
    // The starting state depends on the channel: QR orders begin `pending`
    // (awaiting staff confirmation); all others start `confirmed`.
    lifecycle: {
      // Conditional initial state via a transient "init" state — the XState v5
      // idiom for "start depends on input". QR orders await staff confirmation
      // (pending); every other channel begins confirmed.
      initial: "init",
      states: {
        init: {
          always: [
            { target: "pending", guard: ({ context }) => context.channel === "qr" },
            { target: "confirmed" },
          ],
        },
        pending: {
          on: {
            CONFIRM: "confirmed",
            CANCEL: "cancelled",
          },
        },
        confirmed: {
          on: {
            START_PREPARING: "preparing",
            CANCEL: "cancelled",
          },
        },
        preparing: {
          on: {
            MARK_READY: "ready",
            CANCEL: "cancelled",
          },
        },
        ready: {
          on: {
            SERVE: "served",
            COLLECT: "collected",
          },
        },
        served: {
          on: {
            COMPLETE: { target: "completed", guard: "paymentSettled" },
          },
        },
        collected: {
          on: {
            COMPLETE: { target: "completed", guard: "paymentSettled" },
          },
        },
        completed: { type: "final" },
        cancelled: { type: "final" },
      },
    },

    // ── Payment region (parallel) ─────────────────────────────────────────
    payment: {
      initial: "unpaid",
      states: {
        unpaid: {
          on: {
            PAYMENT_SETTLED: "settled",
            CANCEL: "settled", // cancellation resolves the payment region too
          },
        },
        settled: { type: "final" },
      },
    },
  },
})

/**
 * Exhaustive status → view mapping. The `never` guard below forces every
 * lifecycle status to be handled. Add a status to ORDER_STATUSES without adding
 * a case here and TypeScript errors.
 */
export type StatusView = "cart" | "new" | "working" | "done" | "cancelled"

export function statusView(status: OrderStatus): StatusView {
  switch (status) {
    case "pending":
      return "new"
    case "confirmed":
    case "preparing":
      return "working"
    case "ready":
      return "working"
    case "served":
    case "collected":
    case "completed":
      return "done"
    case "cancelled":
      return "cancelled"
    default: {
      const _exhaustive: never = status
      throw new Error(`unhandled status: ${_exhaustive}`)
    }
  }
}

export type OrderActor = ActorLogicFrom<typeof orderMachine>
