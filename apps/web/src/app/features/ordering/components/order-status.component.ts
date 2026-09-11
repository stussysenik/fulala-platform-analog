/**
 * OrderStatus — renders a placed order's lifecycle. Reads an OrderView (passed in
 * or loaded + live-polled via OrderService), shows the status progress, line
 * items with server-authoritative money via formatCents, and the totals.
 *
 * Money here is entirely from the server (OrderView); the client only displays it.
 */

import { Component, inject, input, signal, computed, DestroyRef } from '@angular/core'
import type { OnInit } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { OrderService } from '../services/order.service'
import { formatCents } from '../../../shared/money.util'
import { STATUS_LABELS, STATUS_FLOW, type OrderView, type OrderStatus } from '../models/ordering.model'

@Component({
  selector: 'app-order-status',
  standalone: true,
  template: `
    @if (loading()) {
      <p class="text-ink/60">Loading order…</p>
    } @else if (error(); as err) {
      <p class="text-red-600">{{ err }}</p>
    } @else if (order(); as o) {
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-3xl font-bold">Order {{ o.dailyNumber ?? o.id.slice(0, 8) }}</h1>
            <p class="text-ink/60">Placed {{ o.createdAt | date: 'medium' }}</p>
          </div>
          <span class="rounded-full bg-brand/10 px-4 py-1 text-sm font-semibold text-brand">
            {{ STATUS_LABELS[o.status] }}
          </span>
        </div>

        <!-- Lifecycle progress -->
        <div class="flex items-center gap-1">
          @for (s of STATUS_FLOW; track s) {
            <div class="flex-1">
              <div
                class="h-2 rounded-full"
                [class.bg-brand]="statusIndex(o.status) >= statusIndex(s)"
                [class.bg-black/10]="statusIndex(o.status) < statusIndex(s)"
              ></div>
              <p class="mt-1 text-center text-[10px] text-ink/60">{{ STATUS_LABELS[s] }}</p>
            </div>
          }
        </div>

        <!-- Lines -->
        <div class="space-y-2 rounded-lg border border-black/5 bg-white p-4">
          @for (line of o.lines; track line.id) {
            <div class="flex items-center justify-between">
              <div>
                <span class="font-medium">{{ line.quantity }}× {{ line.name }}</span>
                @if (line.note) {
                  <span class="block text-xs text-ink/60">{{ line.note }}</span>
                }
              </div>
              <span class="font-medium">{{ formatCents(line.lineTotal) }}</span>
            </div>
          }
          <div class="mt-2 border-t border-black/5 pt-2 space-y-1 text-sm">
            <div class="flex justify-between text-ink/70">
              <span>Subtotal</span><span>{{ formatCents(o.subtotal) }}</span>
            </div>
            <div class="flex justify-between text-ink/70">
              <span>VAT</span><span>{{ formatCents(o.tax) }}</span>
            </div>
            <div class="flex justify-between text-lg font-bold">
              <span>Total</span><span>{{ formatCents(o.total) }}</span>
            </div>
          </div>
        </div>

        @if (o.status === 'cancelled') {
          <p class="rounded-lg bg-red-50 p-3 text-red-700">This order has been cancelled.</p>
        } @else if (o.status === 'completed') {
          <p class="rounded-lg bg-green-50 p-3 text-green-700">Enjoy! Your order is complete.</p>
        } @else {
          <p class="text-sm text-ink/60">Live-updating… we'll reflect changes as they happen.</p>
        }
      </div>
    }
  `,
})
export class OrderStatusComponent implements OnInit {
  private orderService = inject(OrderService)
  private destroyRef = inject(DestroyRef)

  /** Order id to load + poll. When omitted, the parent must set order via input. */
  readonly orderId = input<string>()
  /** Pre-loaded order (e.g. just placed) — skips the initial fetch. */
  readonly orderInput = input<OrderView | null>(null)

  protected readonly STATUS_LABELS = STATUS_LABELS
  protected readonly STATUS_FLOW = STATUS_FLOW

  private readonly _order = signal<OrderView | null>(null)
  private readonly _loading = signal<boolean>(true)
  private readonly _error = signal<string | null>(null)

  protected readonly order = this._order.asReadonly()
  protected readonly loading = this._loading.asReadonly()
  protected readonly error = this._error.asReadonly()

  protected statusIndex(s: OrderStatus): number {
    return STATUS_FLOW.indexOf(s)
  }

  ngOnInit() {
    const pre = this.orderInput()
    if (pre) {
      this._order.set(pre)
      this._loading.set(false)
      // Keep polling even for a pre-loaded order until terminal.
      this.poll(pre.id)
      return
    }
    const id = this.orderId()
    if (!id) {
      this._error.set('No order id.')
      this._loading.set(false)
      return
    }
    this.orderService
      .trackOrder(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: o => {
          this._order.set(o)
          this._loading.set(false)
        },
        error: e => {
          this._error.set(e instanceof Error ? e.message : 'Could not load order.')
          this._loading.set(false)
        },
      })
    this.poll(id)
  }

  private poll(id: string) {
    this.orderService
      .pollOrder(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(o => this._order.set(o))
  }
}
