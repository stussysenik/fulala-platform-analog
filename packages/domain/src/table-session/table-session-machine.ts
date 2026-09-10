/**
 * Table-session lifecycle — XState v5.
 *
 * A session is the container that binds a guest's QR scan to a table and collects
 * every order placed at that table. Multi-device: many guest tokens share one bill.
 *
 *   scanned → ordering ⟳(idle timer) → closed | abandoned
 *
 * `STAFF.CLOSE` is what sets `tables.status = 'cleaning'` — replacing premature
 * status patching. Sessions are idempotent per `(session, code)` so re-scanning does
 * not leak a new session.
 */

import { setup, assign } from "xstate"

export interface TableSessionContext {
  sessionId: string
  tableId: string
  /** Guest devices sharing this bill. */
  guestTokens: string[]
  /** Orders placed within this session. */
  orderIds: string[]
  /** Idle minutes before auto-abandon. */
  idleMinutes: number
  openedAt: number
  closedAt?: number
}

export type TableSessionEvent =
  | { type: "SCAN"; guestToken: string }
  | { type: "ORDER_PLACED"; orderId: string }
  | { type: "ADD_DEVICE"; guestToken: string }
  | { type: "IDLE_TIMEOUT" }
  | { type: "STAFF_CLOSE" }
  | { type: "ABANDON" }

export interface TableSessionInput {
  sessionId: string
  tableId: string
  idleMinutes: number
  openedAt: number
}

export const tableSessionMachine = setup({
  types: {
    context: {} as TableSessionContext,
    events: {} as TableSessionEvent,
    input: {} as TableSessionInput,
  },
}).createMachine({
  id: "tableSession",
  initial: "scanned",
  context: ({ input }) => ({
    sessionId: input.sessionId,
    tableId: input.tableId,
    guestTokens: [],
    orderIds: [],
    idleMinutes: input.idleMinutes,
    openedAt: input.openedAt,
  }),
  states: {
    scanned: {
      on: {
        SCAN: {
          target: "ordering",
          actions: assign({
            guestTokens: ({ context, event }) =>
              context.guestTokens.includes(event.guestToken)
                ? context.guestTokens
                : [...context.guestTokens, event.guestToken],
          }),
        },
      },
    },
    ordering: {
      on: {
        SCAN: {
          actions: assign({
            guestTokens: ({ context, event }) =>
              context.guestTokens.includes(event.guestToken)
                ? context.guestTokens
                : [...context.guestTokens, event.guestToken],
          }),
        },
        ADD_DEVICE: {
          actions: assign({
            guestTokens: ({ context, event }) =>
              context.guestTokens.includes(event.guestToken)
                ? context.guestTokens
                : [...context.guestTokens, event.guestToken],
          }),
        },
        ORDER_PLACED: {
          actions: assign({
            orderIds: ({ context, event }) =>
              context.orderIds.includes(event.orderId)
                ? context.orderIds
                : [...context.orderIds, event.orderId],
          }),
        },
        IDLE_TIMEOUT: "abandoned",
        STAFF_CLOSE: "closed",
        ABANDON: "abandoned",
      },
    },
    closed: { type: "final" },
    abandoned: { type: "final" },
  },
})

export function isOpen(state: string): boolean {
  return state === "scanned" || state === "ordering"
}
