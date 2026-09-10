import { describe, it, expect } from "vitest"
import {
  DEFAULT_VAT,
  toFraction,
  vatFromInclusive,
  vatFromExclusive,
  computeLineVat,
} from "./vat.js"
import { cents } from "../money/cents.js"

describe("vat", () => {
  it("defaults to 12% inclusive", () => {
    expect(DEFAULT_VAT.rate).toBe(1200)
    expect(DEFAULT_VAT.mode).toBe("inclusive")
  })

  it("converts basis points to fraction", () => {
    expect(toFraction(1200)).toBeCloseTo(0.12, 6)
    expect(toFraction(2100)).toBeCloseTo(0.21, 6)
  })

  it("extracts VAT from an inclusive price (per-line rounding)", () => {
    // 125 inclusive at 12%: tax = round(125*0.12/1.12) = round(13.39) = 13
    const tax = vatFromInclusive(cents(125), 1200)
    expect(tax).toBe(13)
    const net = cents(125 - tax)
    expect(net).toBe(112)
  })

  it("adds VAT to an exclusive amount", () => {
    expect(vatFromExclusive(cents(100), 1200)).toBe(12)
    expect(vatFromExclusive(cents(100), 2100)).toBe(21)
  })

  it("computeLineVat returns inclusive total = unitPrice * qty", () => {
    const { subtotal, tax, total } = computeLineVat(cents(125), 2, 1200)
    expect(total).toBe(250) // guest pays 250
    expect(subtotal + tax).toBe(total) // receipt reconciles
  })

  it("mixed-rate lines compute independently", () => {
    const food = computeLineVat(cents(200), 1, 1200)
    const beer = computeLineVat(cents(60), 1, 2100)
    expect(food.total).toBe(200)
    expect(beer.total).toBe(60)
    // different rates, both internally consistent
    expect(food.subtotal + food.tax).toBe(food.total)
    expect(beer.subtotal + beer.tax).toBe(beer.total)
  })
})
