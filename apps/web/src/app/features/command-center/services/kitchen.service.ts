/**
 * KitchenService — the KDS data layer. Fetches the open-order board and the moves
 * an actor may make, and applies transitions over HTTP. The live layer comes from
 * RealtimeService's broadcasts; this service handles the initial load + the
 * authoritative mutations (HTTP, not socket, so the KDS works even if the socket
 * is down — the socket is a convenience, the source of truth is HTTP).
 *
 * Money is never computed here — OrderView is server-priced; we only display it.
 */

import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { OrderView, AllowedTransitionView } from '../../ordering/models/ordering.model'

@Injectable({ providedIn: 'root' })
export class KitchenService {
  private http = inject(HttpClient)

  /** The open-order board (confirmed/preparing/ready), ordered by due time. */
  loadBoard(): Promise<OrderView[]> {
    return firstValueFrom(this.http.get<OrderView[]>('/api/orders'))
  }

  /** The lifecycle moves this actor may make from the order's current status. */
  loadTransitions(orderId: string): Promise<AllowedTransitionView[]> {
    return firstValueFrom(this.http.get<AllowedTransitionView[]>(`/api/orders/${orderId}/transitions`))
  }

  /** Advance an order (OCC-guarded). Returns the updated, server-priced order. */
  transition(orderId: string, target: string, expectedVersion: number, reason?: string): Promise<OrderView> {
    return firstValueFrom(
      this.http.post<OrderView>(`/api/orders/${orderId}/transition`, {
        target,
        expectedVersion,
        reason,
      }),
    )
  }
}
