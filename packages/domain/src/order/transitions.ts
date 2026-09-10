/**
 * The order lifecycle — the single source of truth for which transitions are legal.
 *
 * Every order, regardless of how it enters, walks the same states and may skip one,
 * never invent one. Illegal transitions throw. The XState machine reads this adjacency
 * map; the NestJS handler reads it; tests read it. Nothing else hardcodes status
 * strings.
 *
 * Two axes of gating:
 *   - **channel** (how it enters): `qr` | `preorder` | `delivery` | `retail` | `walkin`
 *   - **actor** (who triggers it): staff roles + customer + system
 *
 * `dine_in` (QR + walk-in) terminates in `served`; preorder/delivery/retail terminate
 * in `collected`/`completed`. `cancelled` is legal from any pre-completion state.
 */

import type { OrderStatus, Role } from "../types/index.js"

export type OrderChannel = "qr" | "preorder" | "delivery" | "retail" | "walkin"

export type TransitionActor = Role | "customer" | "system"

export interface Transition {
  from: OrderStatus
  to: OrderStatus
  /** Who is allowed to make this transition. */
  actors: TransitionActor[]
  /** Which channels allow this transition (`"*"` = all). */
  channels: OrderChannel[] | "*"
  /** Side-effect label — consumed by the handler to fire actions. */
  effect?: TransitionEffect
  label: string
}

export type TransitionEffect =
  | "notify_kitchen"
  | "print_kitchen_ticket"
  | "notify_customer"
  | "release_table"
  | "refund_payment"
  | "close_order"
  | "none"

/** Active = still on the board. */
export const ACTIVE_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
]

/** Terminal = off the board, nothing more can happen (except audit). */
export const TERMINAL_STATUSES: readonly OrderStatus[] = [
  "served",
  "collected",
  "completed",
  "cancelled",
]

export function isActive(status: OrderStatus): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status)
}

export function isTerminal(status: OrderStatus): boolean {
  return (TERMINAL_STATUSES as readonly string[]).includes(status)
}

/**
 * The transition table. Order matters only for readability. The machine + handler
 * both consult this; `assertTransition` is the single guard.
 */
export const ALLOWED_TRANSITIONS: readonly Transition[] = [
  // ── PENDING → CONFIRMED ──────────────────────────────────────────────────
  // QR orders start here (customer submits, waits for staff). Walk-in/staff skip pending.
  {
    from: "pending",
    to: "confirmed",
    actors: ["waiter", "manager", "owner", "system"],
    channels: ["qr"],
    effect: "notify_kitchen",
    label: "Confirm",
  },
  // Customer can cancel their own pending QR order.
  {
    from: "pending",
    to: "cancelled",
    actors: ["customer", "waiter", "manager", "owner"],
    channels: ["qr"],
    effect: "refund_payment",
    label: "Cancel",
  },

  // ── CONFIRMED → PREPARING ───────────────────────────────────────────────
  // Kitchen accepts. All channels.
  {
    from: "confirmed",
    to: "preparing",
    actors: ["kitchen", "waiter", "manager", "owner"],
    channels: "*",
    effect: "print_kitchen_ticket",
    label: "Start Preparing",
  },
  // Staff can cancel a confirmed order (before kitchen starts).
  {
    from: "confirmed",
    to: "cancelled",
    actors: ["waiter", "manager", "owner"],
    channels: "*",
    effect: "refund_payment",
    label: "Cancel",
  },

  // ── PREPARING → READY ───────────────────────────────────────────────────
  // Kitchen marks it done. All channels.
  {
    from: "preparing",
    to: "ready",
    actors: ["kitchen", "waiter", "manager", "owner"],
    channels: "*",
    effect: "notify_customer",
    label: "Ready",
  },
  // Kitchen/manager can cancel while preparing.
  {
    from: "preparing",
    to: "cancelled",
    actors: ["kitchen", "manager", "owner"],
    channels: "*",
    effect: "refund_payment",
    label: "Cancel",
  },

  // ── READY → SERVED (dine-in: QR + walk-in eat-in) ──────────────────────
  {
    from: "ready",
    to: "served",
    actors: ["waiter", "manager", "owner"],
    channels: ["qr", "walkin"],
    effect: "release_table",
    label: "Served",
  },
  // ── READY → COLLECTED (pre-order + delivery + retail pick-up) ───────────
  {
    from: "ready",
    to: "collected",
    actors: ["waiter", "manager", "owner", "customer"],
    channels: ["preorder", "delivery", "retail"],
    effect: "close_order",
    label: "Collected",
  },

  // ── SERVED/COLLECTED → COMPLETED (settled, off the board) ───────────────
  // Guarded on payment settlement by the machine, not here.
  {
    from: "served",
    to: "completed",
    actors: ["waiter", "manager", "owner", "system"],
    channels: "*",
    effect: "close_order",
    label: "Complete",
  },
  {
    from: "collected",
    to: "completed",
    actors: ["waiter", "manager", "owner", "system"],
    channels: "*",
    effect: "close_order",
    label: "Complete",
  },
]

/** The initial status for an order, by channel. */
export function initialStatus(channel: OrderChannel): OrderStatus {
  switch (channel) {
    case "qr":
      return "pending" // customer submits, waits for staff
    case "preorder":
    case "delivery":
    case "retail":
    case "walkin":
      return "confirmed" // staff creates it, already confirmed
  }
}

/** The terminal fulfilment status for a channel (before completion). */
export function fulfilmentStatus(channel: OrderChannel): "served" | "collected" {
  switch (channel) {
    case "qr":
    case "walkin":
      return "served"
    case "preorder":
    case "delivery":
    case "retail":
      return "collected"
  }
}

function channelMatches(
  transition: Transition,
  channel: OrderChannel,
): boolean {
  return transition.channels === "*" || transition.channels.includes(channel)
}

/** All transitions legal from `status` for a given channel + actor. */
export function allowedTransitions(
  status: OrderStatus,
  channel: OrderChannel,
  actor: TransitionActor,
): Transition[] {
  return ALLOWED_TRANSITIONS.filter(
    t => t.from === status && channelMatches(t, channel) && t.actors.includes(actor),
  )
}

/** Can this actor on this channel move status → targetStatus? */
export function canTransition(
  status: OrderStatus,
  targetStatus: OrderStatus,
  channel: OrderChannel,
  actor: TransitionActor,
): boolean {
  return ALLOWED_TRANSITIONS.some(
    t =>
      t.from === status &&
      t.to === targetStatus &&
      channelMatches(t, channel) &&
      t.actors.includes(actor),
  )
}

/** The single guard the handler throws on if it returns false. */
export function assertTransition(
  status: OrderStatus,
  targetStatus: OrderStatus,
  channel: OrderChannel,
  actor: TransitionActor,
): void {
  if (!canTransition(status, targetStatus, channel, actor)) {
    throw new IllegalTransitionError(status, targetStatus, channel, actor)
  }
}

export class IllegalTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
    public readonly channel: OrderChannel,
    public readonly actor: TransitionActor,
  ) {
    super(
      `Illegal transition: ${from} → ${to} for channel ${channel} by ${actor}`,
    )
    this.name = "IllegalTransitionError"
  }
}
