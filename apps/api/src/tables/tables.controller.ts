/**
 * Tables HTTP surface — floor-plan + table + QR + table-session management.
 *
 * Reads are available to any authenticated staff (order:advance covers the KDS,
 * and the floor board is read-heavy). Mutations (create/update table, generate a
 * QR, open a session) require `tables:write` → manager/owner, per the domain's
 * MIN_ROLE_FOR policy. NotFoundException is mapped by the global exception filter.
 */

import { Controller, Get, Post, Body, Param, NotFoundException } from '@nestjs/common'
import { TablesService } from './tables.service.js'
import { RequireRole, type AuthRequest } from '../auth/session.guard.js'
import type { Request } from 'express'
import type { SafeUser } from '../auth/auth.types.js'
import type { NewDiningTableInput } from '../db/database.js'

@Controller('tables')
export class TablesController {
  constructor(private readonly tables: TablesService) {}

  /** The full floor board: floor plans with their tables. */
  @Get()
  board() {
    return this.tables.listBoard()
  }

  /** One table by id. */
  @Get(':id')
  get(@Param('id') id: string) {
    return this.tables.getTable(id)
  }

  /** Create a table (manager+). */
  @Post()
  @RequireRole('tables:write')
  create(@Body() body: NewDiningTableInput) {
    return this.tables.createTable(body)
  }

  /** Update a table (manager+). */
  @Post(':id')
  @RequireRole('tables:write')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.tables.updateTable(id, body)
  }

  /** QR codes for a table. */
  @Get(':id/qr')
  listQr(@Param('id') id: string) {
    return this.tables.listQrCodes(id)
  }

  /** Generate a fresh QR for a table (manager+). */
  @Post(':id/qr')
  @RequireRole('tables:write')
  createQr(@Param('id') id: string) {
    return this.tables.createQrCode({ tableId: id })
  }

  /** Table sessions for a table. */
  @Get(':id/sessions')
  listSessions(@Param('id') id: string) {
    return this.tables.listTableSessions(id)
  }

  /** Open a new table session (manager+). */
  @Post(':id/sessions')
  @RequireRole('tables:write')
  createSession(@Param('id') id: string) {
    return this.tables.createTableSession({ tableId: id })
  }
}
