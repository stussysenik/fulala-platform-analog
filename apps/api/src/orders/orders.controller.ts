/**
 * Orders HTTP surface. Every handler resolves the actor from the session (attached
 * by SessionGuard) and delegates to the Effect.ts `OrdersService`. Domain errors
 * (validation / conflict / illegal-transition / not-found) are caught by
 * `OrderExceptionFilter` and mapped to their proper HTTP status — nothing leaks a
 * 500 for a predictable, typed failure.
 */

import { Controller, Get, Post, Body, Req, Param, UseFilters, NotFoundException, ConflictException, BadRequestException, ForbiddenException, HttpCode } from '@nestjs/common'
import type { Request } from 'express'
import { BaseExceptionFilter } from '@nestjs/core'
import { ArgumentsHost } from '@nestjs/common'
import { OrdersService } from './orders.service.js'
import { Public, RequireRole, type AuthRequest } from '../auth/session.guard.js'
import type { SafeUser } from '../auth/auth.types.js'
import type { CreateOrderDTO, TransitionDTO, OrderActor } from './orders.types.js'

/**
 * Effect.ts wraps every failure that escapes `Effect.runPromise` in a
 * `FiberFailure`, so the raw domain error our guards throw is hidden one layer
 * deep. Nest sees the wrapper (`.name === 'FiberFailure'`) and would map it to a
 * 500. This peels that wrapper off so the filter below can match on the real
 * error name:
 *  - `Die`  → a synchronous throw (e.g. `assertTransition`) → `.defect`
 *  - `Fail` → a typed `Effect.fail` (e.g. `NotFoundError`) → `.error`
 * Anything that isn't a FiberFailure is returned untouched.
 */
const FIBER_FAILURE_CAUSE = Symbol.for('effect/Runtime/FiberFailure/Cause')
function unwrapEffectFailure(err: unknown): unknown {
  if (err && typeof err === 'object' && FIBER_FAILURE_CAUSE in err) {
    const cause = (err as { [FIBER_FAILURE_CAUSE]: { _tag: string; defect?: unknown; error?: unknown } })[FIBER_FAILURE_CAUSE]
    if (cause._tag === 'Die' && cause.defect) return cause.defect
    if (cause._tag === 'Fail' && cause.error) return cause.error
  }
  return err
}

/** Maps the typed domain errors the orders service throws to HTTP statuses. */
export class OrderExceptionFilter extends BaseExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    const e = unwrapEffectFailure(exception) as { name?: string; message?: string }
    if (e.name === 'IllegalTransitionError') {
      return super.catch(new ForbiddenException(e.message), host)
    }
    if (e.name === 'ConflictError' || /stale version/i.test(e.message ?? '')) {
      return super.catch(new ConflictException(e.message), host)
    }
    if (e.name === 'NotFoundError') {
      return super.catch(new NotFoundException(e.message), host)
    }
    if (e.name === 'ValidationError' || /empty|invalid|unknown|archived|missing/i.test(e.message ?? '')) {
      return super.catch(new BadRequestException(e.message), host)
    }
    super.catch(exception, host)
  }
}

@Controller('orders')
@UseFilters(OrderExceptionFilter)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * Create an order (server-authoritative pricing). PUBLIC — this is the guest QR
   * ordering path. It is session-aware: if a staff member is logged in (cookie or
   * Bearer token) the order is attributed to them; otherwise it is a guest order.
   * Faithful to the original Fulala platform, where POST /api/order is public.
   */
  @Post()
  @Public()
  async create(@Body() body: CreateOrderDTO, @Req() req: Request & AuthRequest) {
    const user = req.user as SafeUser | undefined
    const actor: OrderActor = user
      ? { id: user.id, name: user.name, role: user.role }
      : { id: 'guest', name: 'Guest', role: 'guest' }
    return this.orders.createOrder(body, actor)
  }

  /** List open orders — the KDS board. */
  @Get()
  @RequireRole('order:advance')
  list() {
    return this.orders.listOpen()
  }

  /** Fetch one order. */
  @Get(':id')
  @RequireRole('order:advance')
  async get(@Param('id') id: string) {
    return this.orders.getOrder(id)
  }

  /**
   * Public order tracking — a guest reads their order by id. The id is an
   * unguessable UUID (the public QR-ordering model), so read-by-id needs no
   * further credential. Returns the same OrderView the staff path returns —
   * money is authoritative, never client-supplied.
   */
  @Get(':id/public')
  @Public()
  track(@Param('id') id: string) {
    return this.orders.getOrder(id)
  }

  /** The lifecycle moves this actor may make from the order's current status. */
  @Get(':id/transitions')
  @RequireRole('order:advance')
  transitions(@Param('id') id: string, @Req() req: Request & AuthRequest) {
    const user = req.user as SafeUser
    return this.orders.allowedTransitions(id, { id: user.id, name: user.name, role: user.role })
  }

  /** Advance an order's lifecycle (OCC-guarded). Returns 200 + updated order. */
  @Post(':id/transition')
  @HttpCode(200)
  @RequireRole('order:advance')
  async transition(@Param('id') id: string, @Body() body: TransitionDTO, @Req() req: Request & AuthRequest) {
    const user = req.user as SafeUser
    return this.orders.transition(id, body, { id: user.id, name: user.name, role: user.role })
  }
}
