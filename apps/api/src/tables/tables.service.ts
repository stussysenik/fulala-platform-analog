/**
 * TablesService — floor-plan + table + QR + table-session management, as Effect.ts
 * flows over the Database service. All reads/writes go through the typed Database
 * effects; domain errors (not-found) surface for the controller/filter to map.
 *
 * QR codes are the bridge to guest ordering: each table gets a QR whose URL points
 * at the public menu pre-seeded with the table id, so a scan opens the guest flow.
 */

import { Injectable, Inject, Logger } from '@nestjs/common'
import { Effect } from 'effect'
import {
  Database,
  DATA_TOKEN,
  type NewDiningTableInput,
  type NewQrCodeInput,
  type NewTableSessionInput,
} from '../db/database.js'
import { DbError, NotFoundError } from '../db/errors.js'
import type { FloorPlan, DiningTable, QrCode, TableSession } from '../db/schema.js'

@Injectable()
export class TablesService {
  private readonly logger = new Logger(TablesService.name)

  constructor(@Inject(DATA_TOKEN) private readonly database: Database) {}

  /** Active floor plans with their active tables, board-ordered. */
  async listBoard(): Promise<Array<FloorPlan & { tables: DiningTable[] }>> {
    const program = Effect.gen(this, function* () {
      const floors = yield* this.database.listFloorPlans()
      const tables = yield* this.database.listDiningTables()
      const byFloor = new Map<string, DiningTable[]>()
      for (const t of tables) {
        if (!t.floorId) continue
        const arr = byFloor.get(t.floorId) ?? []
        arr.push(t)
        byFloor.set(t.floorId, arr)
      }
      return floors.map(f => ({ ...f, tables: byFloor.get(f.id) ?? [] }))
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`listBoard failed: ${String(err)}`)
      throw err
    })
  }

  async getTable(id: string): Promise<DiningTable> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.getDiningTable(id)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`getTable failed: ${String(err)}`)
      throw err
    })
  }

  async createTable(input: NewDiningTableInput): Promise<DiningTable> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createDiningTable(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`createTable failed: ${String(err)}`)
      throw err
    })
  }

  async updateTable(id: string, patch: Partial<DiningTable>): Promise<DiningTable> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.updateDiningTable(id, patch)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`updateTable failed: ${String(err)}`)
      throw err
    })
  }

  async listQrCodes(tableId: string): Promise<QrCode[]> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.listQrCodes(tableId)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`listQrCodes failed: ${String(err)}`)
      throw err
    })
  }

  /** Generate a fresh QR for a table (rotates the old one's URL). */
  async createQrCode(input: NewQrCodeInput): Promise<QrCode> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createQrCode(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`createQrCode failed: ${String(err)}`)
      throw err
    })
  }

  async listTableSessions(tableId: string): Promise<TableSession[]> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.listTableSessions(tableId)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`listTableSessions failed: ${String(err)}`)
      throw err
    })
  }

  async createTableSession(input: NewTableSessionInput): Promise<TableSession> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createTableSession(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`createTableSession failed: ${String(err)}`)
      throw err
    })
  }
}
