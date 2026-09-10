/**
 * Money is a branded integer (`Cents`) — the single most load-bearing primitive.
 *
 * A stray dollars/cents or `0.12` float becomes a **compile error**, not a refund
 * ticket. Every money value in the system is integer haléř (CZK 1/100). We never
 * construct `Cents` from a float; we parse whole-CZK inputs via `fromCzk` and we
 * format for display via `toCzk`.
 */

declare const CentsBrand: unique symbol

/** Integer haléř. Branded so `42` (cents) cannot pass where dollars are expected. */
export type Cents = number & { readonly [CentsBrand]: typeof CentsBrand }

/** Branded constructor — only call when you *know* the value is already integer cents. */
export function cents(value: number): Cents {
  return Math.round(value) as Cents
}

/** Zero cents. */
export const ZERO: Cents = 0 as Cents

/** Parse a whole-CZK amount (e.g. `125` or `"125"`) into Cents. */
export function fromCzk(czk: number | string): Cents {
  const n = typeof czk === "string" ? Number(czk) : czk
  if (!Number.isFinite(n)) throw new Error(`fromCzk: not a finite number: ${czk}`)
  return Math.round(n * 100) as Cents
}

/** Format cents as a whole-CZK string (e.g. `12500` → `"125"`). */
export function toCzk(c: Cents): string {
  return String(Math.round(c / 100))
}

/** Format cents as a display string with currency (e.g. `12500` → `"125,00 Kč"`). */
export function formatCzk(c: Cents, locale = "cs-CZ"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CZK",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(c / 100)
}

export function add(a: Cents, b: Cents): Cents {
  return (a + b) as Cents
}

export function sub(a: Cents, b: Cents): Cents {
  return (a - b) as Cents
}

/** Multiply cents by an integer quantity — result is still integer cents. */
export function mul(a: Cents, qty: number): Cents {
  return (a * qty) as Cents
}

/** Multiply cents by a fractional rate (e.g. a basis-points rate), rounded to cents. */
export function scale(a: Cents, rate: number): Cents {
  return Math.round(a * rate) as Cents
}

export function sum(values: Cents[]): Cents {
  return values.reduce((acc, v) => add(acc, v), ZERO)
}
