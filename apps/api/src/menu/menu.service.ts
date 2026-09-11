import { Injectable, Inject, Logger } from '@nestjs/common'
import { Effect } from 'effect'
import { Database, DATA_TOKEN } from '../db/database.js'
import { DbError } from '../db/errors.js'
import type { Category, MenuItem } from '../db/schema.js'
import type { NewCategoryInput, NewMenuItemInput } from '../db/database.js'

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

  /** Create a category (manager+). */
  async createCategory(input: NewCategoryInput): Promise<Category> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createCategory(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`createCategory failed: ${String(err)}`)
      throw err
    })
  }

  /** Update a category (manager+). */
  async updateCategory(id: string, patch: Partial<Category>): Promise<Category> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.updateCategory(id, patch)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`updateCategory failed: ${String(err)}`)
      throw err
    })
  }

  /** Create a menu item (manager+). Server-assigns id; money is the integer Cents the manager submits. */
  async createItem(input: NewMenuItemInput): Promise<MenuItem> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.createItem(input)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`createItem failed: ${String(err)}`)
      throw err
    })
  }

  /** Update a menu item (manager+). */
  async updateItem(id: string, patch: Partial<MenuItem>): Promise<MenuItem> {
    const program = Effect.gen(this, function* () {
      return yield* this.database.updateItem(id, patch)
    })
    return Effect.runPromise(program).catch((err: unknown) => {
      this.logger.error(`updateItem failed: ${String(err)}`)
      throw err
    })
  }
}
