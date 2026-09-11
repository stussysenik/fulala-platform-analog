/**
 * KitchenBoard — the KDS. Loads the open-order board over HTTP, then keeps it live
 * via RealtimeService broadcasts (order.created / order.transitioned). Each card
 * shows the order's lines (server-priced, displayed via formatCents) and the
 * lifecycle moves the actor may make — fetched per order and applied over HTTP.
 *
 * The board merges two sources: the HTTP-loaded list (authoritative snapshot) and
 * the realtime signals (live deltas). A transition re-fetches that order so the
 * card reflects the new status + allowed moves.
 */

import { Component, inject, signal, computed, DestroyRef, effect } from '@angular/core'
import type { OnInit } from '@angular/core'
import { KitchenService } from '../services/kitchen.service'
import { RealtimeService } from '../services/realtime.service'
import { formatCents } from '../../../shared/money.util'
import { STATUS_LABELS, type OrderView, type AllowedTransitionView } from '../../ordering/models/ordering.model'

@Component({
  selector: 'app-kitchen-board',
  standalone: true,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-bold">Kitchen display</h1>
        <span class="flex items-center gap-2 text-sm">
          <span class="h-2 w-2 rounded-full" [class.bg-green-500]="realtime.connected()" [class.bg-black/20]="!realtime.connected()"></span>
          {{ realtime.connected() ? 'Live' : 'Connecting…' }}
        </span>
      </div>

      @if (loading()) {
        <p class="text-ink/60">Loading board…</p>
      } @else if (error(); as err) {
        <p class="text-red-600">{{ err }}</p>
      } @else if (orders().length === 0) {
        <p class="text-ink/60">No active orders.</p>
      } @else {
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          @for (o of orders(); track o.id) {
            <article class="rounded-lg border border-black/5 bg-white p-4 shadow-sm">
              <div class="flex items-center justify-between">
                <span class="font-bold">{{ o.dailyNumber ?? o.id.slice(0, 8) }}</span>
                <span class="rounded bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                  {{ STATUS_LABELS[o.status] }}
                </span>
              </div>
              <p class="mt-1 text-xs text-ink/60">
                {{ o.orderType }} · due {{ o.dueAt | date: 'shortTime' }}
                @if (o.customerName) · {{ o.customerName }}
              </p>

              <ul class="mt-3 space-y-1 border-t border-black/5 pt-2">
                @for (line of o.lines; track line.id) {
                  <li class="flex justify-between text-sm">
                    <span>{{ line.quantity }}× {{ line.name }}</span>
                    <span class="text-ink/60">{{ formatCents(line.lineTotal) }}</span>
                  </li>
                }
              </ul>

              @if (transitions[o.id]?.length) {
                <div class="mt-3 flex flex-wrap gap-2">
                  @for (t of transitions[o.id]; track t.to) {
                    <button
                      class="btn-ghost px-3 py-1 text-sm"
                      (click)="advance(o, t.to)"
                    >
                      {{ t.label }}
                    </button>
                  }
                </div>
              }
            </article>
          }
        </div>
      }
    </div>
  `,
})
export class KitchenBoardComponent implements OnInit {
  private kitchen = inject(KitchenService)
  protected realtime = inject(RealtimeService)
  private destroyRef = inject(DestroyRef)

  protected readonly STATUS_LABELS = STATUS_LABELS
  private readonly _orders = signal<OrderView[]>([])
  private readonly _transitions = signal<Record<string, AllowedTransitionView[]>>({})
  private readonly _loading = signal(true)
  private readonly _error = signal<string | null>(null)

  protected readonly orders = this._orders.asReadonly()
  protected readonly transitions = computed(() => this._transitions())
  protected readonly loading = this._loading.asReadonly()
  protected readonly error = this._error.asReadonly()

  constructor() {
    // Live deltas: a created order joins the board; a transitioned order updates in place.
    // effect() runs in an injection context, so it's safe to read the realtime signals.
    effect(() => {
      const created = this.realtime.lastCreated()
      if (created) this.upsertOrder(created)
    })
    effect(() => {
      const transitioned = this.realtime.lastTransitioned()
      if (transitioned) this.upsertOrder(transitioned.order)
    })
  }

  async ngOnInit() {
    this.realtime.connect()
    await this.reload()
  }

  async reload() {
    this._loading.set(true)
    this._error.set(null)
    try {
      const board = await this.kitchen.loadBoard()
      this._orders.set(board)
      await Promise.all(board.map(o => this.loadTransitions(o.id)))
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to load board.')
    } finally {
      this._loading.set(false)
    }
  }

  private async loadTransitions(id: string) {
    try {
      const t = await this.kitchen.loadTransitions(id)
      this._transitions.update(prev => ({ ...prev, [id]: t }))
    } catch {
      // Transitions are best-effort; the card still renders the order.
    }
  }

  private upsertOrder(o: OrderView) {
    const terminal = new Set(['served', 'collected', 'completed', 'cancelled'])
    this._orders.update(list => {
      const idx = list.findIndex(x => x.id === o.id)
      if (idx >= 0) {
        const next = [...list]
        next[idx] = o
        return next
      }
      // New active order joins the board; terminal ones (e.g. a completion broadcast)
      // are dropped if they weren't already shown.
      return terminal.has(o.status) ? list : [o, ...list]
    })
    if (!terminal.has(o.status)) void this.loadTransitions(o.id)
  }

  async advance(o: OrderView, target: string) {
    try {
      const updated = await this.kitchen.transition(o.id, target, o.stateVersion)
      this.upsertOrder(updated)
    } catch (e) {
      // OCC conflict or illegal transition — reload the order to resync.
      this._error.set(e instanceof Error ? e.message : 'Transition failed.')
      await this.reload()
    }
  }
}
