/**
 * Reservations HTTP surface — guest reservation management.
 *
 * Reads are available to any authenticated staff (the host board is read-heavy).
 * Creating a reservation is staff-facing (a host books it for the guest), so it
 * requires `tables:write` → manager/owner. Advancing the lifecycle status
 * (confirm/seat/complete/cancel) requires `order:advance` → waiter+. NotFoundException
 * is mapped by the global exception filter.
 */

import { Controller, Get, Post, Body, Param, NotFoundException } from '@nestjs/common'
import { ReservationsService } from './reservations.service.js'
import { RequireRole } from '../auth/session.guard.js'
import type { Reservation } from '../db/schema.js'
import type { NewReservationInput } from '../db/database.js'

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  /** All reservations, newest day first. */
  @Get()
  list() {
    return this.reservations.list()
  }

  /** One reservation by id. */
  @Get(':id')
  get(@Param('id') id: string) {
    return this.reservations.get(id)
  }

  /** Create a reservation (manager+). */
  @Post()
  @RequireRole('tables:write')
  create(@Body() body: NewReservationInput) {
    return this.reservations.create(body)
  }

  /** Advance a reservation's lifecycle status (waiter+). */
  @Post(':id/status')
  @RequireRole('order:advance')
  updateStatus(@Param('id') id: string, @Body() body: { status: string }) {
    return this.reservations.updateStatus(id, body.status)
  }
}
