/**
 * Shared validation — email, password strength, role checks, option groups.
 * Pure predicates; the Effect.ts auth service and the NestJS DTOs both use these.
 */

import type { Role } from "../types/index.js"

/** Role hierarchy — higher roles include the lower ones' access. */
export const ROLE_RANK: Record<Role, number> = {
  waiter: 1,
  kitchen: 2,
  manager: 3,
  owner: 4,
}

/** True if `role` outranks or equals `required`. */
export function roleSatisfies(role: Role, required: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required]
}

/**
 * The minimum role that can perform a given action — centralizes the policy.
 *
 * Faithful to the original Fulala platform: order *creation* is public (guest QR
 * ordering — no account needed), so it has NO entry here; the create endpoint is
 * marked `@Public()` and resolves the actor from the session only if one is present.
 * Order *advancement* requires `waiter` minimum — with the hierarchy
 * `waiter:1, kitchen:2, manager:3, owner:4`, any authenticated staff can advance.
 */
export const MIN_ROLE_FOR: Record<string, Role> = {
  "order:advance": "waiter",
  "order:cancel": "waiter",
  "menu:write": "manager",
  "tables:write": "manager",
  "staff:write": "owner",
  "settings:write": "owner",
} as const

export function can(role: Role, action: keyof typeof MIN_ROLE_FOR): boolean {
  const required = MIN_ROLE_FOR[action]
  if (!required) return false
  return roleSatisfies(role, required)
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254
}

/** Password must be >= 8 chars with some variety. */
export function isStrongPassword(password: string): boolean {
  if (password.length < 8) return false
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /\d/.test(password)
  return [hasLower, hasUpper, hasDigit].filter(Boolean).length >= 2
}

/** A non-empty, reasonably-sized free-text field. */
export function isNonEmpty(value: string, max = 2000): boolean {
  return value.trim().length > 0 && value.length <= max
}
