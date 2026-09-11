/**
 * MenuService — loads the public menu (GET /api/menu) and caches it in a signal.
 * The menu is the source of truth for display prices; the client never computes
 * money from it, only shows what the API returns.
 */

import { Injectable, inject, signal, computed } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { MenuCategoryView } from '../models/ordering.model'

@Injectable({ providedIn: 'root' })
export class MenuService {
  private http = inject(HttpClient)

  private readonly _categories = signal<MenuCategoryView[]>([])
  private readonly _loading = signal<boolean>(true)
  private readonly _error = signal<string | null>(null)
  private loaded = false

  readonly categories = this._categories.asReadonly()
  readonly loading = this._loading.asReadonly()
  readonly error = this._error.asReadonly()

  /** Flat list of every available item across categories — for lookups. */
  readonly allItems = computed(() => this._categories().flatMap(c => c.items))

  /** Load once; subsequent calls return the cached signal. */
  async loadMenu(): Promise<void> {
    if (this.loaded) return
    this._loading.set(true)
    this._error.set(null)
    try {
      const categories = await firstValueFrom(
        this.http.get<MenuCategoryView[]>('/api/menu'),
      )
      this._categories.set(categories)
      this.loaded = true
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to load the menu.')
    } finally {
      this._loading.set(false)
    }
  }
}
