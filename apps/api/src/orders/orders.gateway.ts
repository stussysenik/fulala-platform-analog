/**
 * Orders Socket.io gateway — the realtime transport for the order lifecycle.
 *
 * A socket authenticates the same way HTTP does (session cookie → AuthService),
 * then joins the store room. The server pushes `order.*` broadcasts; the client
 * may also send `order:create` / `order:transition` intents, which are validated
 * server-side exactly like their HTTP equivalents (role + OCC + server money).
 *
 * Authority is always server-side: a socket intent never bypasses the guards in
 * OrdersService. The transport is a detail; the rules live in the domain.
 */

import { Logger, OnModuleInit } from '@nestjs/common'
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { AuthService } from '../auth/auth.service.js'
import { OrdersService } from './orders.service.js'
import { OrdersRealtime } from './orders-realtime.service.js'
import type { CreateOrderDTO, TransitionDTO } from './orders.types.js'
import type { SafeUser } from '../auth/auth.types.js'

const ORDER_ROOM = 'orders'

@WebSocketGateway({ cors: { origin: '*', credentials: true } })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
  private readonly logger = new Logger(OrdersGateway.name)

  @WebSocketServer()
  server!: Server

  constructor(
    private readonly auth: AuthService,
    private readonly orders: OrdersService,
    private readonly realtime: OrdersRealtime,
  ) {}

  onModuleInit() {
    this.realtime.register(this.server)
    // Authenticate in a handshake middleware so client.data.user is guaranteed
    // to be set BEFORE the client's `connect` event fires. handleConnection
    // alone is racy: it awaits resolveUser, but a client can emit the instant
    // it receives `connect`, before the async handler finishes. Middleware runs
    // during the handshake, so the client only sees `connect` once auth passed.
    this.server.use(async (socket, next) => {
      const user = await this.resolveUser(socket)
      if (!user) {
        next(new Error('authentication required'))
        return
      }
      socket.data.user = user
      next()
    })
  }

  handleConnection(client: Socket) {
    // By the time this runs, middleware has already set client.data.user and the
    // client has not yet received its `connect` event. Join + log only.
    client.join(ORDER_ROOM)
    const user = client.data.user as SafeUser
    this.logger.log(`socket ${client.id} (${user.role} ${user.name}) joined ${ORDER_ROOM}`)
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`socket ${client.id} left`)
  }

  /** Client creates an order over the socket — same server-authoritative path as HTTP. */
  @SubscribeMessage('order:create')
  async onCreate(@MessageBody() body: CreateOrderDTO, @ConnectedSocket() client: Socket) {
    const user = client.data.user as SafeUser
    const order = await this.orders.createOrder(body, { id: user.id, name: user.name, role: user.role })
    // Broadcast to everyone else; the creator already has the response.
    this.realtime.broadcast('order.created', { order })
    return { ok: true, order }
  }

  /** Client advances an order over the socket — OCC + role guarded, like HTTP. */
  @SubscribeMessage('order:transition')
  async onTransition(@MessageBody() body: TransitionDTO & { orderId: string }, @ConnectedSocket() client: Socket) {
    const user = client.data.user as SafeUser
    const order = await this.orders.transition(body.orderId, body, { id: user.id, name: user.name, role: user.role })
    this.realtime.broadcast('order.transitioned', { order, from: order.status, by: user.id })
    return { ok: true, order }
  }

  /** Resolve the session behind a socket from its cookie (mirrors SessionGuard). */
  private resolveUser(client: Socket): Promise<SafeUser | null> {
    const cookieHeader = client.handshake.headers.cookie
    if (!cookieHeader) return Promise.resolve(null)
    const match = cookieHeader.match(/(?:^|;\s*)fulala_session=([^;]+)/)
    const token = match ? decodeURIComponent(match[1]!) : null
    const authHeader = client.handshake.headers.authorization
    const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
    return this.auth.resolveUser(token ?? bearer ?? '')
  }
}
