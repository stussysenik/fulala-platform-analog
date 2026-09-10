import { Component, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { AuthService } from '../auth/auth.service'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="mx-auto max-w-sm py-16">
      <h1 class="mb-6 text-2xl font-bold">Staff sign in</h1>

      <form class="flex flex-col gap-4" (submit)="onSubmit($event)">
        <label class="flex flex-col gap-1 text-sm">
          Email
          <input type="email" [(ngModel)]="email" name="email" required
            class="rounded-lg border border-black/10 px-3 py-2" />
        </label>
        <label class="flex flex-col gap-1 text-sm">
          Password
          <input type="password" [(ngModel)]="password" name="password" required
            class="rounded-lg border border-black/10 px-3 py-2" />
        </label>

        @if (error()) {
          <p class="text-sm text-status-cancelled">{{ error() }}</p>
        }

        <button type="submit" class="btn-brand" [disabled]="loading()">
          {{ loading() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
    </section>
  `,
})
export default class LoginPage {
  private auth = inject(AuthService)
  private router = inject(Router)

  email = ''
  password = ''
  loading = signal(false)
  error = signal('')

  async onSubmit(e: Event): Promise<void> {
    e.preventDefault()
    this.loading.set(true)
    this.error.set('')
    try {
      await this.auth.login(this.email, this.password)
      void this.router.navigate(['/kitchen'])
    } catch {
      this.error.set('Invalid email or password')
    } finally {
      this.loading.set(false)
    }
  }
}
