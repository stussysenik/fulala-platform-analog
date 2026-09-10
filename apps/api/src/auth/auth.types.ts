import type { Role } from '@fulala/domain'

/** A user safe to serialize into a session / API response — never carries the hash. */
export interface SafeUser {
  id: string
  email: string
  name: string
  role: Role
  isActive: boolean
  storeId: string | null
}

export function toSafe(user: {
  id: string
  email: string
  name: string
  role?: string | null | undefined
  isActive?: boolean
  storeId?: string | null
}): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    // The DB role column is free-text; the seed and register path only ever write
    // valid roles, so this cast holds. Validation happens at the write boundary.
    role: (user.role ?? 'waiter') as Role,
    isActive: user.isActive ?? true,
    storeId: user.storeId ?? null,
  }
}
