/**
 * RealtimeService — the client side of the order Socket.io gateway. It maintains
 * a single socket (auth'd by the session cookie, same-origin via the Vite proxy)
 * and exposes the order lifecycle streams as Angular signals.
 *
 * The gateway already authenticates in its handshake middleware and broadcasts
 * `order.created` / `order.transitioned`. This service subscribes to those and
 * mirrors them into signals so the KDS board re-renders live. It also exposes
 * `createOrder` / `transition` intent methods that map 1:1 to the gateway's
 * `order:create` / `order:transition` events.
 *
 * Money is never computed here — every broadcast carries a server-priced OrderView
 * that we only display.
 */

import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core'
import { isPlatformBrowser } from '@angular/common'
import { io, type Socket } from 'socket.io-client'
import type { OrderView, OrderStatus } from '../../ordering/models/ordering.model'

export interface OrderTransitioned {
  order: OrderView
  from: OrderStatus
  by: string
}

@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private platformId = inject(PLATFORM_ID)
  private socket: Socket | null = null

  private readonly _connected = signal(false)
  private readonly _lastCreated = signal<OrderView | null>(null)
  private readonly _lastTransitioned = signal<OrderTransitioned | null>(null)

  readonly connected = this._connected.asReadonly()
  /** The most recent order:created payload. */
  readonly lastCreated = this._lastCreated.asReadonly()
  /** The most recent order:transitioned payload. */
  readonly lastTransitioned = this._lastTransitioned.asReadonly()

  /** Connect (idempotent). No-op on the server — sockets are a browser concern. */
  connect() {
    if (!isPlatformBrowser(this.platformId) || this.socket) return
    // Same-origin: the Vite proxy forwards /socket.io to the NestJS server.
    // The session cookie is sent automatically (credentials: 'same-origin' default).
    this.socket = io({ autoConnect: true, transports: ['websocket', 'polling'] })
    this.socket.on('connect', () => this._connected.set(true))
    this.socket.on('disconnect', () => this._connected.set(false))
    this.socket.on('order.created', (payload: { order: OrderView }) => {
      this._lastCreated.set(payload.order)
    })
    this.socket.on('order.transitioned', (payload: OrderTransitioned) => {
      this._lastTransitioned.set(payload)
    })
  }

  /** Disconnect and tear down listeners. */
  disconnect() {
    this.socket?.disconnect()
    this.socket = null
    this._connected.set(false)
  }

  /** Create an order over the socket — server-authoritative, like HTTP POST. */
  createOrder(dto: unknown): void {
    this.socket?.emit('order:create', dto)
  }

  /** Advance an order over the socket — OCC + role guarded, like HTTP POST. */
  transition(orderId: string, target: OrderStatus, expectedVersion: number, reason?: string): void {
    this.socket?.emit('order:transition', { orderId, target, expectedVersion, reason })
  }
}
