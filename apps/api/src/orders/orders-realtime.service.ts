/**
 * Realtime mediator — breaks the circular dependency between the Socket.io gateway
 * (which owns the `Server`) and the OrdersService (which wants to broadcast).
 *
 * The gateway registers its server here on init; the service calls `broadcast`.
 * Nothing else knows about sockets, so the domain layer stays transport-agnostic.
 */

import { Injectable, Logger } from '@nestjs/common'
import type { Server } from 'socket.io'

@Injectable()
export class OrdersRealtime {
  private readonly logger = new Logger(OrdersRealtime.name)
  private server: Server | null = null

  /** Called by the gateway once its Socket.io server is bound. */
  register(server: Server) {
    this.server = server
    this.logger.log('Socket.io server registered for order broadcasts')
  }

  /** Broadcast an event to every connected client. No-op until a server registers. */
  broadcast(event: string, payload: unknown) {
    if (!this.server) return
    this.server.emit(event, payload)
  }

  /** Broadcast to everyone except the originating socket (echo suppression). */
  broadcastExcept(socketId: string, event: string, payload: unknown) {
    if (!this.server) return
    this.server.except(socketId).emit(event, payload)
  }
}
