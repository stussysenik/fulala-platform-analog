/**
 * Orders module — wires the authoritative order lifecycle: the Effect.ts service
 * (domain pricing + XState transitions + hash-chained ledger), the HTTP controller,
 * and the Socket.io realtime gateway. Imports DatabaseModule for the Effect
 * Database service and AuthService for socket authentication.
 */

import { Module } from '@nestjs/common'
import { OrdersService } from './orders.service.js'
import { OrdersController } from './orders.controller.js'
import { OrdersGateway } from './orders.gateway.js'
import { OrdersRealtime } from './orders-realtime.service.js'
import { DatabaseModule } from '../db/database.module.js'
import { AuthModule } from '../auth/auth.module.js'

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersGateway, OrdersRealtime],
  exports: [OrdersService, OrdersRealtime],
})
export class OrdersModule {}
