/**
 * TablesService — the tables/QR HTTP boundary. Reads the floor board and the
 * per-table QR/session lists; mutations (create/update table, generate QR, open
 * session) require manager+ (the API gates them with @RequireRole('tables:write')).
 */

import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { FloorBoard, DiningTable, QrCode, TableSession } from '../models/command-center.model'

@Injectable({ providedIn: 'root' })
export class TablesService {
  private http = inject(HttpClient)

  loadBoard(): Promise<FloorBoard[]> {
    return firstValueFrom(this.http.get<FloorBoard[]>('/api/tables'))
  }

  createTable(input: {
    floorId: string | null
    label: string
    seats: number
    posX: number | null
    posY: number | null
  }): Promise<DiningTable> {
    return firstValueFrom(this.http.post<DiningTable>('/api/tables', input))
  }

  updateTable(id: string, patch: Partial<DiningTable>): Promise<DiningTable> {
    return firstValueFrom(this.http.post<DiningTable>(`/api/tables/${id}`, patch))
  }

  listQr(tableId: string): Promise<QrCode[]> {
    return firstValueFrom(this.http.get<QrCode[]>(`/api/tables/${tableId}/qr`))
  }

  createQr(tableId: string): Promise<QrCode> {
    return firstValueFrom(this.http.post<QrCode>(`/api/tables/${tableId}/qr`, {}))
  }

  listSessions(tableId: string): Promise<TableSession[]> {
    return firstValueFrom(this.http.get<TableSession[]>(`/api/tables/${tableId}/sessions`))
  }

  createSession(tableId: string): Promise<TableSession> {
    return firstValueFrom(this.http.post<TableSession>(`/api/tables/${tableId}/sessions`, {}))
  }
}
