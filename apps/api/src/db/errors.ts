/**
 * Service error vocabulary — the typed, tagged errors every Effect service speaks.
 *
 * Mirrors the Nuxt `server/services/errors.ts` discipline: every failure is a
 * `TaggedError` (Stripe-style), not a thrown exception or a string. Callers handle
 * them exhaustively — the compiler forces `NotFoundError` to be accounted for
 * separately from `DbError`. No string-matching, no leaky 500s.
 */

import { Data } from 'effect'

export class NotFoundError extends Data.TaggedError('NotFoundError')<{
  readonly entity: string
  readonly id?: string
}> {
  override toString() {
    return `NotFoundError: ${this.entity}${this.id ? ` '${this.id}'` : ''}`
  }
}

export class DbError extends Data.TaggedError('DbError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class ValidationError extends Data.TaggedError('ValidationError')<{
  readonly message: string
  readonly field?: string
}> {
  readonly isValidationError = true
}

export class ConflictError extends Data.TaggedError('ConflictError')<{
  readonly message: string
  readonly field?: string
}> {}
