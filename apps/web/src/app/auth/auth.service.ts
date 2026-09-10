import { computed, Injectable, inject, signal } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import { PLATFORM_ID } from '@angular/core'
import { isPlatformBrowser } from '@angular/common'

/**
 * Client-side session model — mirrors the API's SafeUser. Money never appears
 * here (the client has no wallet); this is purely identity + role for gating.
 */
export interface SessionUser {
  id: string
  email: string
  name: string
  role: 'waiter' | 'kitchen' | 'manager' | 'owner'
  isActive: boolean
  storeId: string | null
}

/**
 * AuthService — the single source of truth for who is signed in on the client.
 *
 * The session is a signal so any component (nav, guards, KDS) reacts to it.
 * On construction it probes GET /api/auth/me; if a session cookie is present
 * the server returns the user, otherwise null. Logging in/out POSTs to the
 * cookie-based session endpoint — no token handling in app code.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient)
  private platformId = inject(PLATFORM_ID)

  /** null = anonymous, undefined = not yet probed. */
  readonly session = signal<SessionUser | null | undefined>(undefined)

  /** True once the initial /me probe resolves. */
  readonly ready = computed(() => this.session() !== undefined)

  /** Convenience derived signals for templates/guards. */
  readonly isAuthenticated = computed(() => this.session() != null)
  readonly role = computed(() => this.session()?.role ?? null)

  constructor() {
    // The /me probe hits the API, which doesn't exist during SSR/prerender.
    // Only probe in the browser; on the server we start as "not yet probed".
    if (isPlatformBrowser(this.platformId)) {
      void this.probe()
    }
  }

  /** Ask the server who we are (cookie is sent automatically). */
  async probe(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ user: SessionUser | null }>('/api/auth/me'))
      this.session.set(res.user)
    } catch {
      this.session.set(null)
    }
  }

  /** Clear the session (e.g. on 401). */
  clear(): void {
    this.session.set(null)
  }

  async login(email: string, password: string): Promise<void> {
    await firstValueFrom(this.http.post<{ user: SessionUser }>('/api/auth/login', { email, password }))
    await this.probe()
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', {}))
    this.session.set(null)
  }
}
