import { Global, Module } from '@nestjs/common'
import { DATA_TOKEN, databaseLive } from './database.js'

/**
 * Global provider for the Effect.ts Database service. Marked @Global so the
 * DATA_TOKEN is available in every module (Menu, Orders, Auth, …) without each
 * module re-importing it. The value is the static `databaseLive` record built
 * over the singleton Drizzle client.
 */
@Global()
@Module({
  providers: [{ provide: DATA_TOKEN, useValue: databaseLive }],
  exports: [DATA_TOKEN],
})
export class DatabaseModule {}
