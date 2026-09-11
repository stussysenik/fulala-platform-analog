/**
 * Tables module — floor-plan + table + QR + table-session management. Imports
 * DatabaseModule for the Effect Database service. The controller gates mutations
 * with @RequireRole('tables:write') (manager+ per the domain policy).
 */

import { Module } from '@nestjs/common'
import { TablesController } from './tables.controller.js'
import { TablesService } from './tables.service.js'
import { DatabaseModule } from '../db/database.module.js'

@Module({
  imports: [DatabaseModule],
  controllers: [TablesController],
  providers: [TablesService],
  exports: [TablesService],
})
export class TablesModule {}
