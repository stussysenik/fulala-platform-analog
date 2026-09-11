/**
 * CartReview — the checkout surface. Editable cart lines (qty/note/remove),
 * order-type + fulfilment + customer form, a display-only running total, and the
 * submit intent. On success the machine moves to `placed` and surfaces the
 * server-authoritative order; the page layer reads placedOrder to redirect.
 *
 * The running total is display-only (menu prices); the charge is computed server
 * side and shown from placedOrder once it returns.
 */

import { Component, inject } from '@angular/core'
import { CartService } from '../services/cart.service'
import { formatCents } from '../../../shared/money.util'
import {
  ORDER_TYPE_LABELS,
  FULFILMENT_LABELS,
  type OrderType,
  type Fulfilment,
} from '../models/ordering.model'

@Component({
  selector: 'app-cart-review',
  standalone: true,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <h1 class="text-3xl font-bold">Your order</h1>
        <button class="btn-ghost" (click)="cart.backToBrowse()">← Back to menu</button>
      </div>

      @if (cart.lines(); as lines) {
        @if (lines.length === 0) {
          <p class="text-ink/60">Your cart is empty.</p>
        } @else {
          <div class="space-y-3">
            @for (line of lines; track line.menuItemId) {
              <div class="flex items-center gap-4 rounded-lg border border-black/5 bg-white p-3">
                <div class="flex-1">
                  <p class="font-medium">{{ line.name }}</p>
                  <p class="text-sm text-ink/60">{{ formatCents(line.unitPrice) }} each</p>
                </div>
                <div class="flex items-center gap-2">
                  <button class="btn-ghost px-2 py-1" (click)="cart.updateQty(line.menuItemId, line.quantity - 1)">−</button>
                  <span class="w-6 text-center">{{ line.quantity }}</span>
                  <button class="btn-ghost px-2 py-1" (click)="cart.updateQty(line.menuItemId, line.quantity + 1)">+</button>
                </div>
                <span class="w-20 text-right font-medium">
                  {{ formatCents(line.unitPrice * line.quantity) }}
                </span>
                <button class="text-red-500 hover:text-red-700" (click)="cart.removeItem(line.menuItemId)">✕</button>
              </div>
            }
          </div>

          <div class="text-right text-lg font-bold">
            Total: {{ formatCents(cart.displayTotal()) }}
            <span class="block text-xs font-normal text-ink/60">display estimate — final total confirmed at placement</span>
          </div>
        }
      }

      <section class="space-y-4 rounded-lg border border-black/5 bg-white p-4">
        <h2 class="text-xl font-bold">How is this for?</h2>
        <div class="flex flex-wrap gap-2">
          @for (type of orderTypes; track type) {
            <button
              class="rounded-full border px-4 py-2 text-sm"
              [class.border-brand]="cart.state().context.orderType === type"
              [class.bg-brand/10]="cart.state().context.orderType === type"
              (click)="cart.setOrderType(type)"
            >
              {{ ORDER_TYPE_LABELS[type] }}
            </button>
          }
        </div>

        @if (cart.state().context.orderType === 'dine_in' || cart.state().context.orderType === 'retail') {
          <div class="flex flex-wrap gap-2">
            @for (f of fulfilments; track f) {
              <button
                class="rounded-full border px-4 py-2 text-sm"
                [class.border-brand]="cart.state().context.fulfilment === f"
                [class.bg-brand/10]="cart.state().context.fulfilment === f"
                (click)="cart.setFulfilment(f)"
              >
                {{ FULFILMENT_LABELS[f] }}
              </button>
            }
          </div>
        }

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="block text-sm">
            <span class="text-ink/70">Name (optional)</span>
            <input
              class="mt-1 w-full rounded border border-black/10 px-3 py-2"
              [value]="cart.state().context.customerName ?? ''"
              (input)="cart.setCustomer($any($event.target).value, cart.state().context.customerPhone)"
            />
          </label>
          <label class="block text-sm">
            <span class="text-ink/70">Phone (optional)</span>
            <input
              class="mt-1 w-full rounded border border-black/10 px-3 py-2"
              [value]="cart.state().context.customerPhone ?? ''"
              (input)="cart.setCustomer(cart.state().context.customerName, $any($event.target).value)"
            />
          </label>
        </div>
      </section>

      <div class="flex items-center justify-end gap-3">
        @if (cart.hasError(); as _e) {
          <span class="text-sm text-red-600">{{ cart.error() }}</span>
        }
        <button
          class="btn-brand px-6 py-3 text-lg"
          [disabled]="cart.submitting()"
          (click)="cart.submit()"
        >
          {{ cart.submitting() ? 'Placing…' : 'Place order' }}
        </button>
      </div>
    </div>
  `,
})
export class CartReviewComponent {
  protected cart = inject(CartService)
  protected readonly ORDER_TYPE_LABELS = ORDER_TYPE_LABELS
  protected readonly FULFILMENT_LABELS = FULFILMENT_LABELS
  protected readonly orderTypes: OrderType[] = ['dine_in', 'preorder', 'delivery', 'retail']
  protected readonly fulfilments: Fulfilment[] = ['eat_in', 'takeaway']
}
