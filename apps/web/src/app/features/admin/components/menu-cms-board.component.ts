/**
 * MenuCmsBoard — the manager+ menu editing surface. Lists the current menu grouped
 * by category and lets a manager add categories and items. Prices are entered in
 * crowns (CZK) for ergonomics but stored as integer Cents — the server is the
 * source of truth for all money; this component only forwards the intent.
 *
 * The public menu (MenuService) is the read path; this is the write path that
 * shapes it. Both read the same underlying rows.
 */

import { Component, inject, signal } from '@angular/core'
import type { OnInit } from '@angular/core'
import { MenuCmsService } from '../services/menu-cms.service'
import { MenuService } from '../../../features/ordering/services/menu.service'
import { AuthService } from '../../../auth/auth.service'
import { formatCents } from '../../../shared/money.util'
import type { MenuCategoryView } from '../../../features/ordering/models/ordering.model'

@Component({
  selector: 'app-menu-cms-board',
  standalone: true,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <h2 class="text-xl font-bold">Menu CMS</h2>
        @if (canManage()) {
          <button class="btn-brand" (click)="addCategory()">+ Add category</button>
        }
      </div>

      @if (loading()) {
        <p class="text-ink/60">Loading menu…</p>
      } @else if (error(); as err) {
        <p class="text-red-600">{{ err }}</p>
      } @else {
        @for (cat of categories(); track cat.category.id) {
          <section class="rounded-lg border border-black/5 bg-white p-4">
            <div class="mb-2 flex items-center justify-between">
              <h3 class="font-bold">{{ cat.category.displayName }}</h3>
              @if (canManage()) {
                <button class="btn-ghost text-xs" (click)="addItem(cat.category.id)">+ Item</button>
              }
            </div>
            @if (cat.items.length === 0) {
              <p class="text-xs text-ink/50">No items.</p>
            } @else {
              <ul class="divide-y divide-black/5">
                @for (item of cat.items; track item.id) {
                  <li class="flex items-center justify-between py-1.5 text-sm">
                    <span>{{ item.name }}</span>
                    <span class="text-ink/60">{{ formatCents(item.price) }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        }
      }
    </div>
  `,
})
export class MenuCmsBoardComponent implements OnInit {
  private menuCms = inject(MenuCmsService)
  private menu = inject(MenuService)
  private auth = inject(AuthService)

  protected readonly formatCents = formatCents
  private readonly _categories = signal<MenuCategoryView[]>([])
  private readonly _loading = signal(true)
  private readonly _error = signal<string | null>(null)

  protected readonly categories = this._categories.asReadonly()
  protected readonly loading = this._loading.asReadonly()
  protected readonly error = this._error.asReadonly()

  /** Only managers/owners may mutate the menu (mirrors the API's menu:write gate). */
  protected canManage = () => {
    const role = this.auth.session()?.role
    return role === 'manager' || role === 'owner'
  }

  async ngOnInit() {
    await this.reload()
  }

  async reload() {
    this._loading.set(true)
    this._error.set(null)
    try {
      await this.menu.loadMenu()
      this._categories.set(this.menu.categories())
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to load menu.')
    } finally {
      this._loading.set(false)
    }
  }

  addCategory() {
    const name = prompt('Category slug (e.g. mains)?')
    if (!name) return
    const displayName = prompt('Display name?')
    if (!displayName) return
    void this.menuCms.createCategory({ name, displayName }).then(() => this.reload())
  }

  addItem(categoryId: string) {
    const name = prompt('Item name?')
    if (!name) return
    const priceCrowns = prompt('Price (CZK)?')
    if (!priceCrowns) return
    const price = Math.round(Number(priceCrowns) * 100)
    void this.menuCms.createItem({ name, price, categoryId }).then(() => this.reload())
  }
}
