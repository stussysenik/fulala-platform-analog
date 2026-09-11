/**
 * MenuList — browse the public menu and add items to the cart. Pure view: it reads
 * MenuService for the menu and dispatches ADD_ITEM intents to CartService. All
 * prices shown are display-only (from the menu); the client computes no money.
 */

import { Component, inject } from '@angular/core'
import type { OnInit } from '@angular/core'
import { MenuService } from '../services/menu.service'
import { CartService } from '../services/cart.service'
import { formatCents } from '../../../shared/money.util'
import type { MenuItem } from '../models/ordering.model'

@Component({
  selector: 'app-menu-list',
  standalone: true,
  template: `
    @if (menu.loading()) {
      <p class="text-ink/60">Loading menu…</p>
    } @else if (menu.error(); as err) {
      <p class="text-red-600">{{ err }}</p>
    } @else {
      <div class="space-y-10">
        @for (cat of menu.categories(); track cat.category.id) {
          <section>
            <h2 class="mb-1 text-2xl font-bold">{{ cat.category.displayName }}</h2>
            @if (cat.category.subtitle) {
              <p class="mb-4 text-sm text-ink/60">{{ cat.category.subtitle }}</p>
            }
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              @for (item of cat.items; track item.id) {
                <article class="flex flex-col rounded-lg border border-black/5 bg-white p-4 shadow-sm">
                  <div class="flex items-start justify-between gap-2">
                    <h3 class="font-semibold">{{ item.name }}</h3>
                    <span class="shrink-0 text-sm font-medium text-brand">
                      {{ formatCents(item.price) }}
                    </span>
                  </div>
                  @if (item.description) {
                    <p class="mt-1 flex-1 text-sm text-ink/60">{{ item.description }}</p>
                  }
                  @if (item.dietaryTags?.length) {
                    <div class="mt-2 flex flex-wrap gap-1">
                      @for (tag of item.dietaryTags; track tag) {
                        <span class="rounded bg-brand/10 px-1.5 py-0.5 text-xs text-brand">{{ tag }}</span>
                      }
                    </div>
                  }
                  <button
                    class="btn-brand mt-3 w-full"
                    [disabled]="!item.isAvailable"
                    (click)="addItem(item)"
                  >
                    {{ item.isAvailable ? 'Add to order' : 'Unavailable' }}
                  </button>
                </article>
              }
            </div>
          </section>
        }
      </div>
    }
  `,
})
export class MenuListComponent implements OnInit {
  protected menu = inject(MenuService)
  private cart = inject(CartService)

  async ngOnInit() {
    await this.menu.loadMenu()
  }

  addItem(item: MenuItem) {
    if (!item.isAvailable) return
    this.cart.addItem({ item, quantity: 1 })
  }
}
