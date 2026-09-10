/**
 * Server-authoritative pricing.
 *
 * The client sends item ids and quantities only. The server computes every price,
 * tax, and total from the menu at that instant — a client-supplied amount is never
 * trusted or stored. This module is pure: given menu items + a selection, it returns
 * the money. No IO, no clock (the caller stamps `at`).
 */

import { type Cents, cents } from "../money/cents.js"
import {
  DEFAULT_VAT,
  computeLineVat,
  type BasisPoints,
  type VatSnapshot,
} from "../tax/vat.js"
import type { MenuItem, OrderLineInput, PriceTier } from "../types/index.js"

export interface PricedLine {
  /** Pre-tax line total in Cents. */
  lineSubtotal: Cents
  /** VAT amount for this line in Cents. */
  lineTax: Cents
  /** Inclusive line total in Cents (= unitPrice * quantity). */
  lineTotal: Cents
}

export interface Totals {
  subtotal: Cents
  tax: Cents
  total: Cents
  /** Per-line VAT snapshot (rate in basis points + mode) — stamped onto the line. */
  vat: VatSnapshot
}

/**
 * Resolve a menu item's unit price for a given quantity, honouring price tiers.
 * Tiers are "at quantity N, the unit price drops to X" — the cheapest eligible tier wins.
 */
export function resolveUnitPrice(item: MenuItem, quantity: number): Cents {
  const tiers = item.priceTiers
  if (!tiers || tiers.length === 0) return cents(item.price)

  const eligible = tiers
    .map(t => ({ t, q: Number(t.quantity) }))
    .filter(({ q }) => Number.isFinite(q) && quantity >= q)

  if (eligible.length === 0) return cents(item.price)

  const best = eligible.reduce((acc, cur) => (cur.t.price < acc.t.price ? cur : acc))
  return cents(best.t.price)
}

/** The VAT rate for an item: its override, or the config default. */
export function itemVatRate(item: MenuItem, fallback: BasisPoints = DEFAULT_VAT.rate): BasisPoints {
  return item.vatRateOverride ?? fallback
}

/**
 * Price a single line: apply the item's (tiered) unit price, snapshot its VAT rate,
 * and compute inclusive subtotal/tax/total rounded per-line.
 */
export function priceLine(
  item: MenuItem,
  input: Pick<OrderLineInput, "quantity">,
  vat: VatSnapshot = DEFAULT_VAT,
): PricedLine {
  const unitPrice = resolveUnitPrice(item, input.quantity)
  const { subtotal, tax, total } = computeLineVat(
    unitPrice,
    input.quantity,
    itemVatRate(item, vat.rate),
  )
  return { lineSubtotal: subtotal, lineTax: tax, lineTotal: total }
}

/**
 * Sum an array of already-priced lines into order totals. Tax is summed from the
 * rounded per-line values (never round-at-end) so every receipt line reconciles.
 */
export function sumTotals(lines: PricedLine[]): Totals {
  const subtotal = lines.reduce((acc, l) => cents(acc + l.lineSubtotal), cents(0))
  const tax = lines.reduce((acc, l) => cents(acc + l.lineTax), cents(0))
  const total = lines.reduce((acc, l) => cents(acc + l.lineTotal), cents(0))
  return { subtotal, tax, total, vat: DEFAULT_VAT }
}

/**
 * Price a full basket: map each input line onto its menu item and compute order
 * totals. The single entry point the NestJS orders handler calls — everything
 * downstream (order row, ledger, receipt) derives from this.
 */
export function priceOrder(
  itemsById: Map<string, MenuItem>,
  lines: Array<Pick<OrderLineInput, "menuItemId" | "quantity">>,
  vat: VatSnapshot = DEFAULT_VAT,
): { priced: PricedLine[]; totals: Totals } {
  const priced: PricedLine[] = lines.map(input => {
    const item = itemsById.get(input.menuItemId)
    if (!item) throw new Error(`priceOrder: unknown menuItemId ${input.menuItemId}`)
    return priceLine(item, input, vat)
  })
  return { priced, totals: sumTotals(priced) }
}

/** Pretty-print a price tier for UI (e.g. "3+ → 99"). */
export function describeTier(tier: PriceTier): string {
  return `${tier.quantity}+ → ${tier.price}`
}
