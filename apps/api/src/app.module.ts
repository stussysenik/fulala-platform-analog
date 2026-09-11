import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import configuration from './config/configuration.js'
import { APP_GUARD } from '@nestjs/core'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { HealthController } from './health/health.controller.js'
import { MenuModule } from './menu/menu.module.js'
import { AuthModule } from './auth/auth.module.js'
import { OrdersModule } from './orders/orders.module.js'
import { TablesModule } from './tables/tables.module.js'
import { ReservationsModule } from './reservations/reservations.module.js'
import { DatabaseModule } from './db/database.module.js'
import { SessionGuard } from './auth/session.guard.js'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    DatabaseModule,
    MenuModule,
    AuthModule,
    OrdersModule,
    TablesModule,
    ReservationsModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    // SessionGuard runs on every route. Routes opt out with @Public(); role
    // gates add @RequireRole(action). The guard reads the session cookie,
    // resolves the user, and attaches it to the request.
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class AppModule {}
