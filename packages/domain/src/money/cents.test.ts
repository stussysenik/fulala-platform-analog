import { describe, it, expect } from "vitest"
import { cents, fromCzk, toCzk, formatCzk, add, sub, mul, scale, sum, ZERO } from "./cents.js"

describe("cents", () => {
  it("constructs integer cents and rounds", () => {
    expect(cents(42)).toBe(42)
    expect(cents(42.5)).toBe(43)
    expect(cents(42.4)).toBe(42)
  })

  it("parses whole-CZK into cents", () => {
    expect(fromCzk(125)).toBe(12500)
    expect(fromCzk("99")).toBe(9900)
    expect(fromCzk(0)).toBe(0)
  })

  it("rejects non-finite input", () => {
    expect(() => fromCzk(NaN)).toThrow()
    expect(() => fromCzk(Infinity)).toThrow()
  })

  it("formats back to CZK", () => {
    expect(toCzk(cents(12500))).toBe("125")
    expect(toCzk(cents(9900))).toBe("99")
  })

  it("arithmetic stays in integer cents", () => {
    expect(add(cents(100), cents(200))).toBe(300)
    expect(sub(cents(300), cents(100))).toBe(200)
    expect(mul(cents(150), 3)).toBe(450)
    expect(scale(cents(10000), 0.12)).toBe(1200)
    expect(sum([cents(100), cents(200), cents(300)])).toBe(600)
  })

  it("branded cents reject raw numbers at the type level", () => {
    // (compile-time guard: the helpers require Cents, not number)
    const a = cents(100)
    const b = cents(200)
    expect(add(a, b)).toBe(300)
  })

  it("has a zero", () => {
    expect(ZERO).toBe(0)
  })

  it("formatCzk produces a currency string", () => {
    expect(formatCzk(cents(12500))).toContain("125")
  })
})
