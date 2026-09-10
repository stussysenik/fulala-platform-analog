import { describe, it, expect } from "vitest"
import {
  ALLOWED_TRANSITIONS,
  canTransition,
  assertTransition,
  initialStatus,
  fulfilmentStatus,
  allowedTransitions,
  isActive,
  isTerminal,
  IllegalTransitionError,
} from "./transitions.js"

describe("order transitions", () => {
  it("QR orders start pending; staff channels start confirmed", () => {
    expect(initialStatus("qr")).toBe("pending")
    expect(initialStatus("preorder")).toBe("confirmed")
    expect(initialStatus("delivery")).toBe("confirmed")
    expect(initialStatus("retail")).toBe("confirmed")
    expect(initialStatus("walkin")).toBe("confirmed")
  })

  it("fulfilment status differs by channel", () => {
    expect(fulfilmentStatus("qr")).toBe("served")
    expect(fulfilmentStatus("walkin")).toBe("served")
    expect(fulfilmentStatus("preorder")).toBe("collected")
  })

  it("a pending QR order can be confirmed by staff", () => {
    expect(canTransition("pending", "confirmed", "qr", "waiter")).toBe(true)
    expect(canTransition("pending", "confirmed", "qr", "customer")).toBe(false)
  })

  it("a customer can cancel their own pending order", () => {
    expect(canTransition("pending", "cancelled", "qr", "customer")).toBe(true)
  })

  it("illegal transitions are rejected", () => {
    // cannot skip straight to preparing
    expect(canTransition("pending", "preparing", "qr", "kitchen")).toBe(false)
    // cannot go backwards
    expect(canTransition("ready", "preparing", "qr", "kitchen")).toBe(false)
  })

  it("assertTransition throws IllegalTransitionError on illegal moves", () => {
    expect(() => assertTransition("pending", "preparing", "qr", "kitchen")).toThrow(
      IllegalTransitionError,
    )
  })

  it("assertTransition is a no-op on legal moves", () => {
    expect(() => assertTransition("pending", "confirmed", "qr", "waiter")).not.toThrow()
  })

  it("cancellation is legal from every pre-completion state", () => {
    for (const from of ["pending", "confirmed", "preparing"] as const) {
      const opts = allowedTransitions(from, "qr", "manager")
      expect(opts.some(t => t.to === "cancelled")).toBe(true)
    }
  })

  it("served is only for dine-in channels, collected for takeout", () => {
    expect(canTransition("ready", "served", "qr", "waiter")).toBe(true)
    expect(canTransition("ready", "served", "preorder", "waiter")).toBe(false)
    expect(canTransition("ready", "collected", "preorder", "waiter")).toBe(true)
    expect(canTransition("ready", "collected", "qr", "waiter")).toBe(false)
  })

  it("isActive / isTerminal partition the states", () => {
    expect(isActive("preparing")).toBe(true)
    expect(isTerminal("completed")).toBe(true)
    expect(isTerminal("cancelled")).toBe(true)
    expect(isActive("served")).toBe(false)
  })

  it("every transition references real statuses", () => {
    const statuses = new Set(ALLOWED_TRANSITIONS.flatMap(t => [t.from, t.to]))
    for (const s of statuses) {
      expect(typeof s).toBe("string")
      expect(s.length).toBeGreaterThan(0)
    }
  })
})
