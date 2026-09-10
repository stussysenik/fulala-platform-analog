/**
 * Hash-chained ledger — the provenance spine of every order.
 *
 * State is the *fold* of the ledger; history is a read, never a second table.
 * Every transition, payment, refund, and cancellation is appended as an event.
 * Each event hashes `prevHash + canonical body`, so tampering with any past event
 * breaks the chain. This module is pure: it returns the next event given the prior
 * head. The Effect.ts `LedgerService` persists it.
 *
 * Runs in the browser (SubtleCrypto) and Node (crypto.subtle / node:crypto), so the
 * same code verifies a receipt on a guest's phone and reconciles in the back office.
 */

import type { LedgerEvent, LedgerEventType, OrderStatus, Tender, Role } from "../types/index.js"

/** Genesis hash — the anchor an order's chain folds from. */
export const GENESIS_HASH = "0".repeat(64)

export interface AppendInput {
  orderId: string
  type: LedgerEventType
  status?: OrderStatus
  tender?: Tender
  /** Amount in Cents when meaningful (payments). */
  amount?: number
  note?: string
  actor: Role | "guest" | "system"
  at: number
  prevHash: string
}

/** Deterministic, key-ordered canonical form — what gets hashed. */
export function canonicalize(input: AppendInput): string {
  return JSON.stringify({
    orderId: input.orderId,
    type: input.type,
    status: input.status ?? null,
    tender: input.tender ?? null,
    amount: input.amount ?? null,
    note: input.note ?? null,
    actor: input.actor,
    at: input.at,
    prevHash: input.prevHash,
  })
}

// Minimal shape we need from the platform crypto object — avoids referencing the
// DOM `Crypto`/`SubtleCrypto` globals so this isomorphic module typechecks without
// the DOM lib. This describes `SubtleCrypto` (whose `.digest` we call).
interface SubtleLike {
  digest: (algo: string, data: Uint8Array) => Promise<ArrayBuffer>
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  // Prefer globalThis.crypto.subtle (browser + Node 18+); `.digest` lives on the
  // `SubtleCrypto` object, not `Crypto` itself. Fall back for older runtimes.
  const subtle = (globalThis as unknown as { crypto?: { subtle?: SubtleLike } }).crypto?.subtle
  if (subtle) {
    const buf = await subtle.digest('SHA-256', data)
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
  }
  // Node fallback without importing node:crypto at the top (keeps this isomorphic).
  const nodeCrypto = await import("node:crypto")
  return nodeCrypto.createHash("sha256").update(input).digest("hex")
}

/**
 * Append the next event. Pure given `prevHash`; the caller reads the head from the
 * ledger first. Returns the full event including its id (first 16 hex chars) and hash.
 */
export async function appendEvent(input: AppendInput): Promise<LedgerEvent> {
  const body = canonicalize(input)
  const hash = await sha256Hex(input.prevHash + body)
  return {
    id: hash.slice(0, 16),
    orderId: input.orderId,
    type: input.type,
    status: input.status,
    tender: input.tender,
    amount: input.amount,
    note: input.note,
    actor: input.actor,
    at: input.at,
    prevHash: input.prevHash,
    hash,
  }
}

/**
 * Verify a chain fold: recompute every hash and confirm each event's `prevHash`
 * equals the previous event's `hash`, starting at GENESIS_HASH. Returns the index of
 * the first tampered event, or -1 if the chain is intact.
 */
export async function verifyChain(events: LedgerEvent[]): Promise<number> {
  let prevHash = GENESIS_HASH
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!
    if (e.prevHash !== prevHash) return i
    const body = canonicalize(e)
    const expected = await sha256Hex(e.prevHash + body)
    if (expected !== e.hash) return i
    prevHash = e.hash
  }
  return -1
}

/** The latest event's hash — the head the next append folds from. */
export function headHash(events: LedgerEvent[]): string {
  return events.length === 0 ? GENESIS_HASH : events[events.length - 1]!.hash
}

/** Reconstruct the order status at each point — state is the fold of the ledger. */
export function foldStatuses(events: LedgerEvent[]): Array<{ at: number; status: OrderStatus }> {
  const out: Array<{ at: number; status: OrderStatus }> = []
  for (const e of events) {
    if (e.status) out.push({ at: e.at, status: e.status })
  }
  return out
}
