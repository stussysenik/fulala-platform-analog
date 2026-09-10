import { Module } from '@nestjs/common'
import { MenuController } from './menu.controller.js'
import { MenuService } from './menu.service.js'
import { DatabaseModule } from '../db/database.module.js'

@Module({
  imports: [DatabaseModule],
  controllers: [MenuController],
  providers: [MenuService],
})
export class MenuModule {}
