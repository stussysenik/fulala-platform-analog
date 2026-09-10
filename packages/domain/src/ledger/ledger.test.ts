import { describe, it, expect } from "vitest"
import {
  appendEvent,
  verifyChain,
  headHash,
  foldStatuses,
  GENESIS_HASH,
} from "./ledger.js"

describe("ledger", () => {
  it("appends an event chained to the genesis hash", async () => {
    const e = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    expect(e.prevHash).toBe(GENESIS_HASH)
    expect(e.hash).toHaveLength(64)
    expect(e.id).toHaveLength(16)
  })

  it("chains successive events", async () => {
    const e1 = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    const e2 = await appendEvent({
      orderId: "o1",
      type: "status_changed",
      status: "confirmed",
      actor: "waiter",
      at: 1100,
      prevHash: e1.hash,
    })
    expect(e2.prevHash).toBe(e1.hash)
  })

  it("verifies an intact chain", async () => {
    const e1 = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    const e2 = await appendEvent({
      orderId: "o1",
      type: "status_changed",
      status: "confirmed",
      actor: "waiter",
      at: 1100,
      prevHash: e1.hash,
    })
    expect(await verifyChain([e1, e2])).toBe(-1)
  })

  it("detects a tampered event", async () => {
    const e1 = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    const e2 = await appendEvent({
      orderId: "o1",
      type: "status_changed",
      status: "confirmed",
      actor: "waiter",
      at: 1100,
      prevHash: e1.hash,
    })
    // Tamper with e2's actor.
    const tampered = { ...e2, actor: "owner" as const }
    const idx = await verifyChain([e1, tampered])
    expect(idx).toBe(1)
  })

  it("headHash is genesis for empty, else last hash", () => {
    expect(headHash([])).toBe(GENESIS_HASH)
  })

  it("foldStatuses reconstructs status history", async () => {
    const e1 = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    const e2 = await appendEvent({
      orderId: "o1",
      type: "status_changed",
      status: "confirmed",
      actor: "waiter",
      at: 1100,
      prevHash: e1.hash,
    })
    const folded = foldStatuses([e1, e2])
    expect(folded).toEqual([{ at: 1100, status: "confirmed" }])
  })

  it("the same inputs always produce the same hash (deterministic)", async () => {
    const a = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    const b = await appendEvent({
      orderId: "o1",
      type: "order_created",
      actor: "system",
      at: 1000,
      prevHash: GENESIS_HASH,
    })
    expect(a.hash).toBe(b.hash)
  })
})
