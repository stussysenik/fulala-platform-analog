/**
 * Client-side command-center types — the staff surfaces (KDS, Tables/QR). These
 * mirror the API's floor/table/QR/session rows (apps/api db/schema). They live
 * here because they're wire/view shapes, not domain logic.
 */

import type { OrderView, AllowedTransitionView } from '../../ordering/models/ordering.model'

export type { OrderView, AllowedTransitionView }

/** A floor plan row (mirrors the dining_tables schema select type). */
export interface FloorPlan {
  id: string
  name: string
  level: string | null
  sortOrder: number
  isActive: boolean
}

/** A dining table row. */
export interface DiningTable {
  id: string
  floorId: string | null
  label: string
  seats: number
  status: string
  posX: number | null
  posY: number | null
  sortOrder: number
  isActive: boolean
}

/** A QR code row. */
export interface QrCode {
  id: string
  tableId: string | null
  token: string
  url: string
  isActive: boolean
  createdAt: number
  rotatedAt: number | null
}

/** A table-session row. */
export interface TableSession {
  id: string
  tableId: string
  token: string
  status: string
  dayKey: string | null
  openedAt: number
  closedAt: number | null
}

/** A floor plan with its tables nested — what the board endpoint returns. */
export interface FloorBoard extends FloorPlan {
  tables: DiningTable[]
}

export const TABLE_STATUS_LABELS: Record<string, string> = {
  free: 'Free',
  occupied: 'Occupied',
  reserved: 'Reserved',
  dirty: 'Dirty',
}
