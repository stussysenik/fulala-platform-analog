import { Component, inject } from '@angular/core'
import { RouterLink } from '@angular/router'
import { defineRouteMeta } from '@analogjs/router'
import { MenuListComponent } from '../features/ordering/components/menu-list.component'
import { CartService } from '../features/ordering/services/cart.service'
import { formatCents } from '../shared/money.util'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-menu-page',
  standalone: true,
  imports: [RouterLink, MenuListComponent],
  template: `
    <section class="py-6">
      <div class="mb-6 flex items-center justify-between">
        <h1 class="text-3xl font-bold">Menu</h1>
        @if (cart.itemCount() > 0) {
          <a routerLink="/cart" class="btn-brand">
            Review order ({{ cart.itemCount() }}) — {{ formatCents(cart.displayTotal()) }}
          </a>
        }
      </div>
      <app-menu-list />
    </section>
  `,
})
export default class MenuPage {
  protected cart = inject(CartService)
}
