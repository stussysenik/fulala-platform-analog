/**
 * Payment lifecycle — XState v5.
 *
 * Models how money moves for one payment attempt, with the typed error branches
 * that the Effect.ts `PaymentProvider` service returns. The IO itself lives in the
 * Effect layer; this machine only describes the states and the events that move
 * between them.
 *
 *   requires_payment → authorizing → authorized → capturing → captured → completed
 *                                                         ↘ failed
 *                                              refunded ↗
 */

import { setup, assign } from "xstate"
import type { Tender } from "../types/index.js"
import { type Cents } from "../money/cents.js"

export type PaymentError = "gateway" | "declined" | "network" | "internal"

export interface PaymentContext {
  tender: Tender
  amount: Cents
  /** Idempotency key — survives retries/duplicate callbacks. */
  idempotencyKey: string
  providerRef?: string
  failure?: PaymentError
  attempt: number
}

export type PaymentEvent =
  | { type: "AUTHORIZE" }
  | { type: "AUTHORIZED"; providerRef: string }
  | { type: "CAPTURE" }
  | { type: "CAPTURED" }
  | { type: "COMPLETE" }
  | { type: "FAIL"; error: PaymentError }
  | { type: "RETRY" }
  | { type: "REFUND" }
  | { type: "REFUNDED" }

export interface PaymentInput {
  tender: Tender
  amount: Cents
  idempotencyKey: string
}

export const paymentMachine = setup({
  types: {
    context: {} as PaymentContext,
    events: {} as PaymentEvent,
    input: {} as PaymentInput,
  },
}).createMachine({
  id: "payment",
  initial: "requires_payment",
  context: ({ input }) => ({
    tender: input.tender,
    amount: input.amount,
    idempotencyKey: input.idempotencyKey,
    attempt: 0,
  }),
  states: {
    requires_payment: {
      on: { AUTHORIZE: "authorizing" },
    },
    authorizing: {
      on: {
        AUTHORIZED: {
          target: "authorized",
          actions: assign({ providerRef: ({ event }) => event.providerRef }),
        },
        FAIL: { target: "failed", actions: assign({ failure: ({ event }) => event.error }) },
      },
    },
    authorized: {
      on: {
        CAPTURE: "capturing",
        REFUND: "refunding",
      },
    },
    capturing: {
      on: {
        CAPTURED: "captured",
        FAIL: { target: "failed", actions: assign({ failure: ({ event }) => event.error }) },
      },
    },
    captured: {
      on: { COMPLETE: "completed" },
    },
    failed: {
      on: {
        RETRY: {
          target: "authorizing",
          actions: assign({ attempt: ({ context }) => context.attempt + 1 }),
        },
      },
    },
    refunding: {
      on: {
        REFUNDED: "refunded",
        FAIL: { target: "failed", actions: assign({ failure: ({ event }) => event.error }) },
      },
    },
    completed: { type: "final" },
    refunded: { type: "final" },
  },
})

/** True once the payment reached a state from which money is settled. */
export function isSettled(status: string): boolean {
  return status === "captured" || status === "completed"
}
