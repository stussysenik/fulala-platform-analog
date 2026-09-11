/**
 * ReservationsBoard — the host reservation surface. Lists reservations by day, lets
 * staff create one (manager+) and advance its lifecycle (waiter+). The status flow
 * is a small state machine (pending → confirmed → seated → completed | cancelled);
 * the next moves are derived from RESERVATION_ADVANCE and applied over HTTP.
 */

import { Component, inject, signal } from '@angular/core'
import type { OnInit } from '@angular/core'
import { ReservationsService } from '../services/reservations.service'
import { AuthService } from '../../../auth/auth.service'
import {
  RESERVATION_STATUS_LABELS,
  RESERVATION_ADVANCE,
  type Reservation,
} from '../models/admin.model'

@Component({
  selector: 'app-reservations-board',
  standalone: true,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <h2 class="text-xl font-bold">Reservations</h2>
        @if (canManage()) {
          <button class="btn-brand" (click)="create()">+ New reservation</button>
        }
      </div>

      @if (loading()) {
        <p class="text-ink/60">Loading reservations…</p>
      } @else if (error(); as err) {
        <p class="text-red-600">{{ err }}</p>
      } @else if (reservations().length === 0) {
        <p class="text-ink/60">No reservations yet.</p>
      } @else {
        <div class="space-y-3">
          @for (r of reservations(); track r.id) {
            <div class="flex items-center justify-between rounded-lg border border-black/5 bg-white p-4">
              <div>
                <p class="font-semibold">{{ r.guestName }} · {{ r.partySize }} guests</p>
                <p class="text-sm text-ink/60">{{ r.date }} · {{ r.timeSlot }} {{ r.endTime ? '– ' + r.endTime : '' }}</p>
                <p class="text-xs text-ink/50">{{ r.phone }}</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">
                  {{ RESERVATION_STATUS_LABELS[r.status] ?? r.status }}
                </span>
                @if (canAdvance()) {
                  @for (next of nextMoves(r); track next) {
                    <button class="btn-ghost text-xs" (click)="advance(r, next)">
                      → {{ RESERVATION_STATUS_LABELS[next] ?? next }}
                    </button>
                  }
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ReservationsBoardComponent implements OnInit {
  private reservationsSvc = inject(ReservationsService)
  private auth = inject(AuthService)

  protected readonly RESERVATION_STATUS_LABELS = RESERVATION_STATUS_LABELS
  private readonly _reservations = signal<Reservation[]>([])
  private readonly _loading = signal(true)
  private readonly _error = signal<string | null>(null)

  protected readonly reservations = this._reservations.asReadonly()
  protected readonly loading = this._loading.asReadonly()
  protected readonly error = this._error.asReadonly()

  /** Manager+ can create; waiter+ can advance (mirrors the API gates). */
  protected canManage = () => {
    const role = this.auth.session()?.role
    return role === 'manager' || role === 'owner'
  }

  protected canAdvance = () => {
    const role = this.auth.session()?.role
    return role === 'waiter' || role === 'manager' || role === 'owner'
  }

  async ngOnInit() {
    await this.reload()
  }

  async reload() {
    this._loading.set(true)
    this._error.set(null)
    try {
      this._reservations.set(await this.reservationsSvc.list())
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to load reservations.')
    } finally {
      this._loading.set(false)
    }
  }

  nextMoves(r: Reservation): string[] {
    return RESERVATION_ADVANCE[r.status] ?? []
  }

  async advance(r: Reservation, status: string) {
    try {
      await this.reservationsSvc.updateStatus(r.id, status)
      await this.reload()
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to update status.')
    }
  }

  create() {
    const guestName = prompt('Guest name?')
    if (!guestName) return
    const phone = prompt('Phone?')
    if (!phone) return
    const partySize = Number(prompt('Party size?', '2') ?? '2')
    const date = prompt('Date (YYYY-MM-DD)?', new Date().toISOString().slice(0, 10) ?? '')
    if (!date) return
    const timeSlot = prompt('Time slot (e.g. 19:00)?')
    if (!timeSlot) return
    void this.submit({ guestName, phone, partySize, date, timeSlot })
  }

  private async submit(input: { guestName: string; phone: string; partySize: number; date: string; timeSlot: string }) {
    try {
      await this.reservationsSvc.create(input)
      await this.reload()
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to create reservation.')
    }
  }
}
