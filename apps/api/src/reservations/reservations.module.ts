import { Module } from '@nestjs/common'
import { ReservationsController } from './reservations.controller.js'
import { ReservationsService } from './reservations.service.js'
import { DatabaseModule } from '../db/database.module.js'

@Module({
  imports: [DatabaseModule],
  controllers: [ReservationsController],
  providers: [ReservationsService],
})
export class ReservationsModule {}
