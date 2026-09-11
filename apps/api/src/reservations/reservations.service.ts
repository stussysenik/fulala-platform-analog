/**
 * ReservationsService — guest reservation management as Effect.ts flows over the
 * Database service. Reservations track guest name/phone/party/time + a lifecycle
 * status (pending → confirmed → seated → completed/cancelled).
 */

import { Injectable, Inject, Logger } from '@nestjs/common'
import { Effect } from 'effect'
import { Database, DATA_TOKEN } from '../db/database.js'
import { DbError, NotFoundError } from '../db/errors.js'
import type { Reservation } from '../db/schema.js'

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name)

  constructor(@Inject(DATA_TOKEN) private readonly database: Database) {}

  /** All reservations, newest first. */
  async list(): Promise<Reservation[]> {
    const program: Effect.Effect<Reservation[], DbError> = Effect.gen(this, function* () {
      return yield* this.database.listReservations()
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`list failed: ${String(err)}`)
      throw err
    })
  }

  async get(id: string): Promise<Reservation> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.getReservation(id)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`get failed: ${String(err)}`)
      throw err
    })
  }

  async create(input: NewReservationInput): Promise<Reservation> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createReservation(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`create failed: ${String(err)}`)
      throw err
    })
  }

  async updateStatus(id: string, status: string): Promise<Reservation> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.updateReservation(id, { status })
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`updateStatus failed: ${String(err)}`)
      throw err
    })
  }
}

export interface NewReservationInput {
  guestName: string
  phone: string
  email?: string
  partySize: number
  date: string
  timeSlot: string
  endTime?: string
  specialRequests?: string
}
