import { Component, inject } from '@angular/core'
import { RouterLink } from '@angular/router'
import { AuthService } from '../auth/auth.service'
import { CartService } from '../features/ordering/services/cart.service'
import { formatCents } from '../shared/money.util'

/**
 * Global nav — adapts to the session. Guests see Menu + Sign in; staff see the
 * KDS, Tables, and Admin links their role permits. The session signal drives
 * everything here, so it re-renders the instant login/logout resolves.
 */
@Component({
  selector: 'app-nav',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="sticky top-0 z-10 border-b border-black/5 bg-paper/90 backdrop-blur">
      <nav class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a routerLink="/" class="text-xl font-bold text-brand">Fulala</a>

        <div class="flex items-center gap-4">
          <a routerLink="/menu" class="hover:text-brand">Menu</a>
          @if (cart.itemCount() > 0) {
            <a routerLink="/cart" class="rounded-full bg-brand/10 px-3 py-1 text-sm font-medium text-brand hover:bg-brand/20">
              Cart ({{ cart.itemCount() }}) · {{ formatCents(cart.displayTotal()) }}
            </a>
          }

          @if (auth.session(); as user) {
            @if (user) {
              <a routerLink="/kitchen" class="hover:text-brand">Kitchen</a>
              <a routerLink="/tables" class="hover:text-brand">Tables</a>
              @if (user.role === 'manager' || user.role === 'owner') {
                <a routerLink="/admin" class="hover:text-brand">Admin</a>
              }
              <span class="text-sm text-ink/60">{{ user.name }}</span>
              <button class="btn-ghost" (click)="auth.logout()">Sign out</button>
            } @else {
              <a routerLink="/login" class="btn-brand">Sign in</a>
            }
          }
        </div>
      </nav>
    </header>
  `,
})
export class NavComponent {
  protected auth = inject(AuthService)
  protected cart = inject(CartService)
}
