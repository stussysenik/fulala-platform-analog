import { Component, inject } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { AuthService } from './auth/auth.service'
import { NavComponent } from './layout/nav.component'

/**
 * Root shell. The nav is always present (it adapts to the session), and the
 * router outlet swaps the surface beneath it. Surfaces are lazy-loaded pages
 * under pages/, so the shell itself stays light.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavComponent],
  template: `
    <div class="min-h-screen bg-paper text-ink">
      <app-nav />
      <main class="mx-auto max-w-6xl px-4 py-6">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppComponent {
  // Reference AuthService at boot so the session probe runs once and the nav can
  // render authenticated state immediately, not after first interaction.
  protected auth = inject(AuthService)
}
