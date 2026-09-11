/**
 * Menu CMS controller — write operations for categories and menu items. These are
 * the manager+ tools to run the menu (the public GET /api/menu is read-only).
 * Every handler is gated @RequireRole('menu:write') → manager/owner, per the
 * domain's MIN_ROLE_FOR policy.
 */

import { Controller, Post, Body, Param, NotFoundException } from '@nestjs/common'
import { MenuService } from './menu.service.js'
import { RequireRole } from '../auth/session.guard.js'
import type { Category, MenuItem } from '../db/schema.js'

@Controller('menu/cms')
export class MenuCmsController {
  constructor(private readonly menu: MenuService) {}

  // ── Categories ──────────────────────────────────────────────────────────────

  @Post('categories')
  @RequireRole('menu:write')
  createCategory(
    @Body()
    body: {
      name: string
      displayName: string
      displayNameLocal?: string
      subtitle?: string
      sortOrder?: number
    },
  ) {
    return this.menu.createCategory({
      name: body.name,
      displayName: body.displayName,
      displayNameLocal: body.displayNameLocal,
      subtitle: body.subtitle,
      sortOrder: body.sortOrder ?? 0,
    })
  }

  @Post('categories/:id')
  @RequireRole('menu:write')
  updateCategory(@Param('id') id: string, @Body() body: Partial<Category>) {
    return this.menu.updateCategory(id, body)
  }

  // ── Menu items ─────────────────────────────────────────────────────────────

  @Post('items')
  @RequireRole('menu:write')
  createItem(
    @Body()
    body: {
      name: string
      description?: string
      price: number
      categoryId: string
      dietaryTags?: string[]
      optionGroups?: unknown
      department?: string
    },
  ) {
    return this.menu.createItem({
      name: body.name,
      description: body.description,
      price: body.price,
      categoryId: body.categoryId,
      dietaryTags: body.dietaryTags,
      optionGroups: body.optionGroups,
      department: body.department,
    })
  }

  @Post('items/:id')
  @RequireRole('menu:write')
  updateItem(@Param('id') id: string, @Body() body: Partial<MenuItem>) {
    return this.menu.updateItem(id, body)
  }
}
