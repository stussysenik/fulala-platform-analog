import { Component, computed, inject } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { defineRouteMeta } from '@analogjs/router'
import { OrderStatusComponent } from '../features/ordering/components/order-status.component'

export const routeMeta = defineRouteMeta({})

/**
 * Public order tracker — /order-tracker/:id. Reads the order id from the route
 * and hands it to OrderStatusComponent, which loads + live-polls the order via
 * the public GET /api/orders/:id/public endpoint. No auth needed (id is a UUID).
 */
@Component({
  selector: 'app-order-tracker-page',
  standalone: true,
  imports: [OrderStatusComponent],
  template: `
    <section class="py-6">
      @if (orderId(); as id) {
        <app-order-status [orderId]="id" />
      } @else {
        <p class="text-ink/60">No order id provided.</p>
      }
    </section>
  `,
})
export default class OrderTrackerPage {
  private route = inject(ActivatedRoute)
  protected orderId = computed(() => this.route.snapshot.paramMap.get('id'))
}
