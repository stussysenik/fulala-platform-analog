import { Component, signal } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'
import { ReservationsBoardComponent } from '../features/admin/components/reservations-board.component'
import { MenuCmsBoardComponent } from '../features/admin/components/menu-cms-board.component'

export const routeMeta = defineRouteMeta({})

type Tab = 'reservations' | 'menu'

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [ReservationsBoardComponent, MenuCmsBoardComponent],
  template: `
    <section class="mx-auto max-w-5xl py-6">
      <h1 class="mb-4 text-3xl font-bold">Admin</h1>
      <nav class="mb-6 flex gap-2 border-b border-black/10">
        @for (t of tabs; track t) {
          <button
            class="px-4 py-2 text-sm font-medium transition"
            [class.border-b-2]="active() === t"
            [class.border-brand]="active() === t"
            [class.text-brand]="active() === t"
            [class.text-ink/60]="active() !== t"
            (click)="active.set(t)"
          >
            {{ tabLabels[t] }}
          </button>
        }
      </nav>

      @switch (active()) {
        @case ('reservations') {
          <app-reservations-board />
        }
        @case ('menu') {
          <app-menu-cms-board />
        }
      }
    </section>
  `,
})
export default class AdminPage {
  protected readonly tabs: Tab[] = ['reservations', 'menu']
  protected readonly tabLabels: Record<Tab, string> = {
    reservations: 'Reservations',
    menu: 'Menu CMS',
  }
  protected readonly active = signal<Tab>('reservations')
}
