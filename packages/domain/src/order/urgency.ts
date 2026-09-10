/**
 * Urgency bands + day summary for the command-center strip and the KDS board.
 *
 * The board sorts by when an order must be READY (`dueAt`). Urgency is that same
 * number said in words, cut from the prep-lead window:
 *   overdue — past its promise (sorts first)
 *   now     — second half of the window: should be in a pan or in a hand
 *   soon    — first half of the window: it is coming
 *   later   — outside the lead window
 */

import type { OrderStatus } from "../types/index.js"

export type Urgency = "overdue" | "now" | "soon" | "later"

export const URGENCY_RANK: Record<Urgency, number> = {
  overdue: 0,
  now: 1,
  soon: 2,
  later: 3,
}

/**
 * When the guest actually expects it. A dine-in order is due the moment it is typed
 * (`dueAt === createdAt`) — read literally that makes every walk-in overdue one second
 * after arrival. The kitchen's own window is the promise for an asap order: it is late
 * when it has taken longer than the lead time, not when it was ordered. Timed orders
 * (preorder/delivery/retail) name their own promise and are returned untouched.
 */
export function promisedAt(dueAt: number, createdAt: number, leadMinutes: number): number {
  return dueAt <= createdAt ? createdAt + leadMinutes * 60_000 : dueAt
}

export function urgencyOf(dueAt: number, now: number, leadMinutes: number): Urgency {
  const remaining = dueAt - now
  if (remaining < 0) return "overdue"
  const lead = leadMinutes * 60_000
  if (remaining > lead) return "later"
  return remaining * 2 > lead ? "soon" : "now"
}

export interface OpenRow {
  dueAt: number
  urgency: Urgency
}

export interface MoneyRow {
  total: number
  paymentStatus: "paid" | "unpaid" | "partial" | "refunded"
  cancelled: boolean
}

export interface DaySummary {
  open: number
  overdue: number
  dueWithinHour: number
  settledToday: number
  outstandingToday: number
}

export function summariseDay(open: OpenRow[], today: MoneyRow[], now: number): DaySummary {
  let overdue = 0
  let dueWithinHour = 0
  for (const o of open) {
    if (o.urgency === "overdue") overdue++
    else if (o.dueAt - now <= 60 * 60_000) dueWithinHour++
  }
  let settledToday = 0
  let outstandingToday = 0
  for (const m of today) {
    if (m.cancelled || m.paymentStatus === "refunded") continue // owes nothing
    if (m.paymentStatus === "paid") settledToday += m.total
    else outstandingToday += m.total // unpaid or partial still owes the balance
  }
  return { open: open.length, overdue, dueWithinHour, settledToday, outstandingToday }
}

/** Board sort key: overdue first, then by dueAt ascending. */
export function boardSortKey(dueAt: number, now: number, leadMinutes: number): number {
  const urgency = urgencyOf(dueAt, now, leadMinutes)
  return URGENCY_RANK[urgency] * 1e12 + dueAt
}

export function isOnBoard(status: OrderStatus): boolean {
  return status === "confirmed" || status === "preparing" || status === "ready"
}
