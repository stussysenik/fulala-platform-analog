/**
 * MenuCmsService — the admin data layer for editing the menu (categories + items).
 * These are the manager+ tools that mutate the menu the public GET /api/menu reads.
 * Money is the integer Cents the manager submits; the server is authoritative.
 */

import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Category, MenuItem } from '@fulala/domain'

export interface NewCategoryInput {
  name: string
  displayName: string
  displayNameLocal?: string
  subtitle?: string
  sortOrder?: number
}

export interface NewMenuItemInput {
  name: string
  description?: string
  price: number
  categoryId: string
  dietaryTags?: string[]
  optionGroups?: unknown
  department?: string
}

@Injectable({ providedIn: 'root' })
export class MenuCmsService {
  private http = inject(HttpClient)

  createCategory(input: NewCategoryInput): Promise<Category> {
    return firstValueFrom(this.http.post<Category>('/api/menu/cms/categories', input))
  }

  updateCategory(id: string, patch: Partial<Category>): Promise<Category> {
    return firstValueFrom(this.http.post<Category>(`/api/menu/cms/categories/${id}`, patch))
  }

  createItem(input: NewMenuItemInput): Promise<MenuItem> {
    return firstValueFrom(this.http.post<MenuItem>('/api/menu/cms/items', input))
  }

  updateItem(id: string, patch: Partial<MenuItem>): Promise<MenuItem> {
    return firstValueFrom(this.http.post<MenuItem>(`/api/menu/cms/items/${id}`, patch))
  }
}
