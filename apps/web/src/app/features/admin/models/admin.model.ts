/**
 * Client-side admin-tool types — the staff surfaces behind /admin (reservations,
 * menu CMS). These mirror the API's reservation row; they live here because they're
 * wire/view shapes, not domain logic.
 */

/** A reservation row (mirrors the reservations schema select type). */
export interface Reservation {
  id: string
  reservationType: string
  guestName: string
  phone: string
  email: string | null
  partySize: number
  date: string
  timeSlot: string
  endTime: string | null
  eventType: string | null
  specialRequests: string | null
  status: string
  tableId: string | null
  storeId: string | null
  createdAt: number
  updatedAt: number
}

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  seated: 'Seated',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** The lifecycle moves a host may make — the reservation status state machine. */
export const RESERVATION_ADVANCE: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['seated', 'cancelled'],
  seated: ['completed'],
  completed: [],
  cancelled: [],
}
