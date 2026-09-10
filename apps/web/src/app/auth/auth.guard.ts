import { inject } from '@angular/core'
import { type CanMatchFn, Router, type UrlTree } from '@angular/router'
import { AuthService } from './auth.service'

/**
 * Route guards — role-aware gating for staff surfaces. Each guard reads the
 * AuthService session signal; if the user lacks the role, it redirects to /login
 * (or / for anonymous). These are lazy-loaded in routes via canMatch so the
 * guarded module never downloads for an unauthorized visitor.
 */

/** Any authenticated staff member. */
export const staffGuard: CanMatchFn = () => {
  const auth = inject(AuthService)
  const router = inject(Router)
  const user = auth.session()
  // undefined = still probing; wait. null = anonymous → login.
  if (user === undefined) return router.parseUrl('/')
  if (user === null) return router.parseUrl('/login')
  return true
}

/** Manager or owner — admin surface. */
export const managerGuard: CanMatchFn = () => {
  const auth = inject(AuthService)
  const router = inject(Router)
  const user = auth.session()
  if (user === undefined) return router.parseUrl('/')
  if (user === null) return router.parseUrl('/')
  return user.role === 'manager' || user.role === 'owner' ? true : router.parseUrl('/')
}
