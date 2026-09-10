/**
 * Money formatting — the one place the client turns integer Cents into a price
 * string. The client NEVER computes money (the server is authoritative); it only
 * displays what the API returns. CZK by default; the symbol is decorative.
 */
export function formatCents(cents: number, locale = 'cs-CZ', currency = 'CZK'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100)
}
