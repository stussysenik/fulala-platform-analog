/**
 * Pure guards + validation helpers shared across order, payment, and table-session
 * logic. No IO, no clock — just predicates and the errors they throw.
 */

import type { MenuItem, OptionGroup } from "../types/index.js"
import { type Cents } from "../money/cents.js"

/** A line references only available, non-archived items. */
export function assertAvailable(itemsById: Map<string, MenuItem>, menuItemId: string): MenuItem {
  const item = itemsById.get(menuItemId)
  if (!item) throw new ValidationError(`Unknown menu item: ${menuItemId}`)
  if (!item.isAvailable) throw new ValidationError(`Item not available: ${item.name}`)
  if (item.archivedAt != null) throw new ValidationError(`Item archived: ${item.name}`)
  return item
}

/** Quantity is a positive integer within a sane bound. */
export function assertQuantity(qty: number): void {
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
    throw new ValidationError(`Invalid quantity: ${qty}`)
  }
}

/** Every required option group on an item has a selection. */
export function assertOptions(item: MenuItem, selections: Record<string, string[]>): void {
  for (const group of item.optionGroups ?? []) {
    if (!group.required) continue
    const chosen = selections[group.key]
    if (!chosen || chosen.length === 0) {
      throw new ValidationError(`Missing required option: ${group.label ?? group.key}`)
    }
  }
}

/** A basket is non-empty and its total is positive. */
export function assertBasket(lines: unknown[], total: Cents): void {
  if (lines.length === 0) throw new ValidationError("Basket is empty")
  if (total <= 0) throw new ValidationError("Order total must be positive")
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ValidationError"
  }
}
