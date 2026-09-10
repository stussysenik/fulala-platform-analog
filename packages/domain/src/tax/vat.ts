/**
 * VAT — inclusive, 12% default, single source of truth.
 *
 * `vatConfig` is a **singleton** concept: the *only* place the rate lives. The rate
 * is stored in **basis points** (1200 = 12%) to avoid float drift. Each order/line
 * snapshots `{rate, mode}` at creation so historical orders stay stable when the rate
 * changes (mixed-rate orders — 12% food + 21% beer — are itemizable and correct).
 *
 * Czech menu prices are VAT-inclusive on the receipt, so the default mode is
 * `inclusive`: a listed price of 125 CZK *includes* the tax; the pre-tax amount is
 * `price / (1 + rate)`.
 */

import { cents, type Cents } from "../money/cents.js"

export type VatMode = "inclusive" | "exclusive"

/** Rate in basis points (e.g. 1200 = 12%, 2100 = 21%). */
export type BasisPoints = number

export interface VatConfig {
  /** Rate in basis points. Default 1200 = 12% (CZ food). */
  rate: BasisPoints
  mode: VatMode
}

/** Snapshot stamped onto each order/line at creation — immune to later rate changes. */
export interface VatSnapshot {
  rate: BasisPoints
  mode: VatMode
}

/** The canonical default — 12% inclusive. The single source of truth. */
export const DEFAULT_VAT: VatConfig = { rate: 1200, mode: "inclusive" }

/** Convert basis points to a fractional rate (1200 → 0.12). */
export function toFraction(basisPoints: BasisPoints): number {
  return basisPoints / 10_000
}

/**
 * Extract the VAT *amount* from an inclusive price.
 *
 * inclusive price P includes tax: P = net + net*rate = net*(1+rate), so
 * net = P/(1+rate) and tax = P - net = P*rate/(1+rate).
 *
 * Rounded per-line (not round-at-end) so every receipt line reconciles.
 */
export function vatFromInclusive(price: Cents, rate: BasisPoints): Cents {
  const r = toFraction(rate)
  return Math.round((price * r) / (1 + r)) as Cents
}

/** Add VAT to an exclusive (pre-tax) amount. */
export function vatFromExclusive(amount: Cents, rate: BasisPoints): Cents {
  return Math.round(amount * toFraction(rate)) as Cents
}

/**
 * Given a line's **inclusive** unit price and a quantity, compute the per-line
 * subtotal (pre-tax), tax, and inclusive total — all in Cents.
 *
 * Because VAT is inclusive, the line total the guest pays is simply
 * `unitPrice * quantity`; the "subtotal" and "tax" are derived for the receipt.
 */
export function computeLineVat(
  unitPriceInclusive: Cents,
  quantity: number,
  rate: BasisPoints,
): { subtotal: Cents; tax: Cents; total: Cents } {
  const total = cents(unitPriceInclusive * quantity)
  const tax = vatFromInclusive(total, rate)
  const subtotal = cents(total - tax)
  return { subtotal, tax, total }
}
