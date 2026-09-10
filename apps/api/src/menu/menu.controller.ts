import { Controller, Get } from '@nestjs/common'
import { Public } from '../auth/session.guard.js'
import { MenuService } from './menu.service.js'

@Controller('menu')
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Public()
  @Get()
  list() {
    return this.menu.listMenu()
  }
}
