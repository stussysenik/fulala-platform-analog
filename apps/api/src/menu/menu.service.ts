import { Injectable, Inject, Logger } from '@nestjs/common'
import { Effect } from 'effect'
import { Database, DATA_TOKEN } from '../db/database.js'
import { DbError } from '../db/errors.js'
import type { Category, MenuItem } from '../db/schema.js'

export interface MenuCategoryView {
  category: Category
  items: MenuItem[]
}

@Injectable()
export class MenuService {
  private readonly logger = new Logger(MenuService.name)

  constructor(@Inject(DATA_TOKEN) private readonly database: Database) {}

  /** Active categories with their active items, board-ordered. */
  async listMenu(): Promise<MenuCategoryView[]> {
    const program: Effect.Effect<MenuCategoryView[], DbError> = Effect.gen(this, function* () {
      const cats = yield* this.database.listCategories()
      const items = yield* this.database.listMenuItems(true)
      const byCat = new Map<string, MenuItem[]>()
      for (const it of items) {
        const arr = byCat.get(it.categoryId) ?? []
        arr.push(it)
        byCat.set(it.categoryId, arr)
      }
      return cats.map(c => ({ category: c, items: byCat.get(c.id) ?? [] }))
    })

    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`listMenu failed: ${String(err)}`)
      throw err
    })
  }
}
