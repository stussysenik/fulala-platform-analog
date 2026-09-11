/**
 * OrderService — the ordering HTTP boundary. Two public operations:
 *  - createOrder: POST /api/orders with item ids + quantities only (the server
 *    computes all money — the DTO deliberately has no amount fields).
 *  - trackOrder:  GET /api/orders/:id/public — the public tracker endpoint.
 *
 * pollOrder wraps trackOrder on an interval for live status updates.
 */

import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable, firstValueFrom, timer, switchMap, shareReplay, takeWhile } from 'rxjs'
import type { OrderView } from '../models/ordering.model'

/** A create DTO — identity + quantity only, no money (server-authoritative). */
export interface CreateOrderRequest {
  orderType: string
  fulfilment?: string
  source: string
  customerName?: string
  customerPhone?: string
  lines: Array<{ menuItemId: string; quantity: number; options?: Record<string, string[]>; note?: string }>
  note?: string
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient)

  /** Place an order. Returns the server-priced OrderView. */
  createOrder(dto: CreateOrderRequest): Observable<OrderView> {
    return this.http.post<OrderView>('/api/orders', dto)
  }

  /** Read one order by id — public tracker endpoint. */
  trackOrder(id: string): Observable<OrderView> {
    return this.http.get<OrderView>(`/api/orders/${id}/public`)
  }

  /**
   * Poll an order until it reaches a terminal status or the poll cap is hit.
   * Shares a single underlying request across subscribers per poll.
   */
  pollOrder(id: string, intervalMs = 5000, maxPolls = 60): Observable<OrderView> {
    const terminal = new Set(['completed', 'cancelled'])
    let polls = 0
    return timer(0, intervalMs).pipe(
      switchMap(() => this.trackOrder(id)),
      takeWhile(order => {
        polls += 1
        return !terminal.has(order.status) && polls < maxPolls
      }, true),
      shareReplay({ bufferSize: 1, refCount: true }),
    )
  }
}
