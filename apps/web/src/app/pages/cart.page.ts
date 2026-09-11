import { Component, inject, effect } from '@angular/core'
import { Router } from '@angular/router'
import { defineRouteMeta } from '@analogjs/router'
import { CartReviewComponent } from '../features/ordering/components/cart-review.component'
import { CartService } from '../features/ordering/services/cart.service'

export const routeMeta = defineRouteMeta({})

/**
 * Checkout page. Shows the cart review form; once the cart machine reaches
 * `placed`, an effect redirects to the shareable tracker (/order-tracker/:id).
 */
@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CartReviewComponent],
  template: `<section class="py-6"><app-cart-review /></section>`,
})
export default class CartPage {
  private cart = inject(CartService)
  private router = inject(Router)

  constructor() {
    effect(() => {
      const o = this.cart.placedOrder()
      if (o) this.router.navigate(['/order-tracker', o.id])
    })
  }
}
