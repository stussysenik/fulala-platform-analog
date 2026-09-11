/**
 * ReservationsService — the admin data layer for guest reservations. Fetches the
 * reservation list, creates one (host books it for the guest), and advances its
 * lifecycle status. All mutations are server-authoritative and role-gated; this
 * service only forwards the intent.
 */

import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Reservation } from '../models/admin.model'

export interface NewReservationInput {
  guestName: string
  phone: string
  email?: string
  partySize: number
  date: string
  timeSlot: string
  endTime?: string
  specialRequests?: string
}

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private http = inject(HttpClient)

  list(): Promise<Reservation[]> {
    return firstValueFrom(this.http.get<Reservation[]>('/api/reservations'))
  }

  create(input: NewReservationInput): Promise<Reservation> {
    return firstValueFrom(this.http.post<Reservation>('/api/reservations', input))
  }

  updateStatus(id: string, status: string): Promise<Reservation> {
    return firstValueFrom(this.http.post<Reservation>(`/api/reservations/${id}/status`, { status }))
  }
}
