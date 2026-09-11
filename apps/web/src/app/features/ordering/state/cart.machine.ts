/**
 * Cart machine — the single source of truth for the guest checkout, as one XState
 * v5 statechart. It owns the entire flow: browsing → reviewing → submitting →
 * placed, with an error state reachable from submitting.
 *
 * Design notes:
 *  - All the money here is DISPLAY-ONLY. Line totals are derived from the menu's
 *    unitPrice (snapshotted at add time) purely so the UI can show a running
 *    total. The authoritative money comes back in `placedOrder` from the server.
 *  - The machine is framework-agnostic pure logic. CartService wraps it for
 *    Angular; the reducers/guards/selectors are unit-testable with no framework.
 *  - Events are intent-shaped (ADD_ITEM, SUBMIT, …) — components dispatch intents,
 *    never mutate state.
 *  - onDone/onError use inline assign: the invoked actor's output/error event is
 *    scoped by those transitions, so no event.type guard is needed (and a guard
 *    would be a type error — the done/error event isn't in the CartEvent union).
 */

import { setup, assign, fromPromise } from 'xstate'
import type { MenuItem, OrderType, Fulfilment, OrderView } from '../models/ordering.model'
import type { CartLine, LineOptions } from '../models/ordering.model'

/** Payload for ADD_ITEM — identity + quantity, no money (money rule). */
export interface AddItemInput {
  item: MenuItem
  quantity: number
  options?: LineOptions
  note?: string
}

export type CartEvent =
  | { type: 'ADD_ITEM'; input: AddItemInput }
  | { type: 'REMOVE_ITEM'; menuItemId: string }
  | { type: 'UPDATE_QTY'; menuItemId: string; quantity: number }
  | { type: 'SET_OPTION'; menuItemId: string; options: LineOptions }
  | { type: 'SET_NOTE'; menuItemId: string; note: string }
  | { type: 'SET_ORDER_TYPE'; orderType: OrderType }
  | { type: 'SET_FULFILMENT'; fulfilment: Fulfilment }
  | { type: 'SET_CUSTOMER'; name?: string; phone?: string }
  | { type: 'GO_TO_REVIEW' }
  | { type: 'BACK_TO_BROWSE' }
  | { type: 'SUBMIT' }
  | { type: 'RESET' }

export interface CartContext {
  lines: CartLine[]
  orderType: OrderType
  fulfilment: Fulfilment | undefined
  customerName: string | undefined
  customerPhone: string | undefined
  /** The placed order (server-authoritative money) once SUBMIT succeeds. */
  placedOrder: OrderView | null
  error: string | null
}

/** The DTO shape the submit actor sends — item ids + quantities only, no money. */
export interface CreateOrderDto {
  orderType: OrderType
  fulfilment?: Fulfilment
  source: string
  customerName?: string
  customerPhone?: string
  lines: Array<{ menuItemId: string; quantity: number; options?: LineOptions; note?: string }>
}

/** What the invoked submit actor needs — injected so the machine stays pure. */
export interface SubmitDeps {
  /** Build the create-DTO from the cart (client sends ids+qty only). */
  buildDto: (ctx: CartContext) => CreateOrderDto
  /** Place the order against the API; returns the server-priced OrderView. */
  submit: (dto: CreateOrderDto) => Promise<OrderView>
}

export function createCartMachine(deps: SubmitDeps) {
  return setup({
    types: {} as {
      context: CartContext
      events: CartEvent
    },
    guards: {
      /** Can submit: has lines and a valid order type. */
      canSubmit: ({ context }) =>
        context.lines.length > 0 && context.orderType.length > 0,
      isEmpty: ({ context }) => context.lines.length === 0,
    },
    actors: {
      submitOrder: fromPromise(async ({ input }: { input: CartContext }) => {
        const dto = deps.buildDto(input)
        return deps.submit(dto)
      }),
    },
  }).createMachine({
    id: 'cart',
    initial: 'browsing',
    context: {
      lines: [],
      orderType: 'dine_in',
      fulfilment: 'eat_in',
      customerName: undefined,
      customerPhone: undefined,
      placedOrder: null,
      error: null,
    },
    states: {
      browsing: {
        on: {
          ADD_ITEM: {
            actions: assign(({ context, event }) => {
              const { item, quantity, options, note } = event.input
              const existing = context.lines.findIndex(l => l.menuItemId === item.id)
              if (existing >= 0) {
                const lines = context.lines.map((l, i) =>
                  i === existing ? { ...l, quantity: l.quantity + quantity, options, note } : l,
                )
                return { lines }
              }
              return {
                lines: [
                  ...context.lines,
                  { menuItemId: item.id, name: item.name, unitPrice: item.price, quantity, options, note },
                ],
              }
            }),
          },
          REMOVE_ITEM: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.filter(l => l.menuItemId !== event.menuItemId),
            })),
          },
          UPDATE_QTY: {
            actions: assign(({ context, event }) => {
              if (event.quantity <= 0) {
                return { lines: context.lines.filter(l => l.menuItemId !== event.menuItemId) }
              }
              return {
                lines: context.lines.map(l =>
                  l.menuItemId === event.menuItemId ? { ...l, quantity: event.quantity } : l,
                ),
              }
            }),
          },
          SET_OPTION: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.map(l =>
                l.menuItemId === event.menuItemId ? { ...l, options: event.options } : l,
              ),
            })),
          },
          SET_NOTE: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.map(l =>
                l.menuItemId === event.menuItemId ? { ...l, note: event.note } : l,
              ),
            })),
          },
          SET_ORDER_TYPE: {
            actions: assign(({ event }) => ({ orderType: event.orderType })),
          },
          SET_FULFILMENT: {
            actions: assign(({ event }) => ({ fulfilment: event.fulfilment })),
          },
          SET_CUSTOMER: {
            actions: assign(({ event }) => ({ customerName: event.name, customerPhone: event.phone })),
          },
          GO_TO_REVIEW: { target: 'reviewing' },
        },
      },
      reviewing: {
        on: {
          BACK_TO_BROWSE: { target: 'browsing' },
          ADD_ITEM: {
            actions: assign(({ context, event }) => {
              const { item, quantity, options, note } = event.input
              const existing = context.lines.findIndex(l => l.menuItemId === item.id)
              if (existing >= 0) {
                const lines = context.lines.map((l, i) =>
                  i === existing ? { ...l, quantity: l.quantity + quantity, options, note } : l,
                )
                return { lines }
              }
              return {
                lines: [
                  ...context.lines,
                  { menuItemId: item.id, name: item.name, unitPrice: item.price, quantity, options, note },
                ],
              }
            }),
          },
          REMOVE_ITEM: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.filter(l => l.menuItemId !== event.menuItemId),
            })),
          },
          UPDATE_QTY: {
            actions: assign(({ context, event }) => {
              if (event.quantity <= 0) {
                return { lines: context.lines.filter(l => l.menuItemId !== event.menuItemId) }
              }
              return {
                lines: context.lines.map(l =>
                  l.menuItemId === event.menuItemId ? { ...l, quantity: event.quantity } : l,
                ),
              }
            }),
          },
          SET_OPTION: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.map(l =>
                l.menuItemId === event.menuItemId ? { ...l, options: event.options } : l,
              ),
            })),
          },
          SET_NOTE: {
            actions: assign(({ context, event }) => ({
              lines: context.lines.map(l =>
                l.menuItemId === event.menuItemId ? { ...l, note: event.note } : l,
              ),
            })),
          },
          SET_ORDER_TYPE: {
            actions: assign(({ event }) => ({ orderType: event.orderType })),
          },
          SET_FULFILMENT: {
            actions: assign(({ event }) => ({ fulfilment: event.fulfilment })),
          },
          SET_CUSTOMER: {
            actions: assign(({ event }) => ({ customerName: event.name, customerPhone: event.phone })),
          },
          SUBMIT: { target: 'submitting', guard: 'canSubmit' },
        },
      },
      submitting: {
        invoke: {
          id: 'submitOrder',
          src: 'submitOrder',
          input: ({ context }) => context,
          onDone: {
            target: 'placed',
            actions: assign(({ event }) => ({ placedOrder: event.output, error: null })),
          },
          onError: {
            target: 'error',
            actions: assign(({ event }) => ({
              error: event.error instanceof Error ? event.error.message : 'Could not place the order.',
            })),
          },
        },
      },
      placed: {
        on: {
          RESET: {
            target: 'browsing',
            actions: assign(() => ({ lines: [], placedOrder: null, error: null })),
          },
        },
      },
      error: {
        on: {
          BACK_TO_BROWSE: {
            target: 'browsing',
            actions: assign(() => ({ lines: [], placedOrder: null, error: null })),
          },
          SUBMIT: { target: 'submitting', guard: 'canSubmit' },
        },
      },
    },
  })
}

/** Display-only running total (Cents) from menu prices — never the charge amount. */
export function cartDisplayTotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
}

/** Total item count across lines — drives the nav badge. */
export function cartItemCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity, 0)
}
