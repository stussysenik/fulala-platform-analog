/**
 * TablesBoard — the floor-plan + tables + QR surface. Loads the floor board, renders
 * each floor's tables positioned on a simple grid (posX/posY as percentages), and
 * lets a manager generate a QR for any table. QR codes link to the public menu
 * pre-seeded with the table id — scanning one opens the guest ordering flow.
 *
 * Table mutations require manager+ (the API gates them); the create-QR control is
 * shown only when the session has sufficient role (read from AuthService).
 */

import { Component, inject, signal, computed } from '@angular/core'
import type { OnInit } from '@angular/core'
import { TablesService } from '../services/tables.service'
import { AuthService } from '../../../auth/auth.service'
import { TABLE_STATUS_LABELS, type FloorBoard, type DiningTable, type QrCode } from '../models/command-center.model'

@Component({
  selector: 'app-tables-board',
  standalone: true,
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-bold">Tables &amp; QR</h1>
        @if (canManage()) {
          <button class="btn-brand" (click)="addTable()">+ Add table</button>
        }
      </div>

      @if (loading()) {
        <p class="text-ink/60">Loading floor…</p>
      } @else if (error(); as err) {
        <p class="text-red-600">{{ err }}</p>
      } @else {
        @for (floor of boards(); track floor.id) {
          <section class="rounded-lg border border-black/5 bg-white p-4">
            <h2 class="mb-3 text-lg font-bold">{{ floor.name }}</h2>
            <div class="relative min-h-[200px] rounded bg-paper/50">
              @for (t of floor.tables; track t.id) {
                <button
                  class="absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-lg border text-xs font-medium shadow-sm transition"
                  [class.border-green-500]="t.status === 'free'"
                  [class.bg-green-50]="t.status === 'free'"
                  [class.border-amber-500]="t.status === 'occupied'"
                  [class.bg-amber-50]="t.status === 'occupied'"
                  [class.border-blue-500]="t.status === 'reserved'"
                  [class.bg-blue-50]="t.status === 'reserved'"
                  [style.left]="(t.posX ?? 10) + '%'"
                  [style.top]="(t.posY ?? 10) + '%'"
                  (click)="selectTable(t)"
                >
                  {{ t.label }}
                  <span class="block text-[10px] text-ink/60">{{ TABLE_STATUS_LABELS[t.status] ?? t.status }}</span>
                </button>
              }
            </div>
          </section>
        }
      }

      @if (selected(); as sel) {
        <aside class="fixed inset-y-0 right-0 w-full max-w-sm border-l border-black/5 bg-white p-6 shadow-xl">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold">{{ sel.label }}</h3>
            <button class="text-ink/50 hover:text-ink" (click)="selected.set(null)">✕</button>
          </div>
          <p class="text-sm text-ink/60">{{ sel.seats }} seats · {{ TABLE_STATUS_LABELS[sel.status] ?? sel.status }}</p>

          <div class="mt-4">
            <h4 class="mb-2 text-sm font-semibold">QR codes</h4>
            @if (canManage()) {
              <button class="btn-ghost mb-2 text-sm" (click)="generateQr(sel)">Generate QR</button>
            }
            <div class="space-y-2">
              @for (qr of qrCodes(); track qr.id) {
                <div class="rounded border border-black/5 p-2 text-xs">
                  <a [href]="qr.url" target="_blank" class="text-brand hover:underline break-all">{{ qr.url }}</a>
                  <p class="text-ink/50">Created {{ qr.createdAt | date: 'short' }}</p>
                </div>
              }
              @if (qrCodes().length === 0) {
                <p class="text-xs text-ink/50">No QR codes yet.</p>
              }
            </div>
          </div>
        </aside>
      }
    </div>
  `,
})
export class TablesBoardComponent implements OnInit {
  private tables = inject(TablesService)
  private auth = inject(AuthService)

  protected readonly TABLE_STATUS_LABELS = TABLE_STATUS_LABELS
  private readonly _boards = signal<FloorBoard[]>([])
  private readonly _loading = signal(true)
  private readonly _error = signal<string | null>(null)
  private readonly _qrCodes = signal<QrCode[]>([])

  protected readonly boards = this._boards.asReadonly()
  protected readonly loading = this._loading.asReadonly()
  protected readonly error = this._error.asReadonly()
  protected readonly selected = signal<DiningTable | null>(null)
  protected readonly qrCodes = computed(() => this._qrCodes())

  /** Manager/owner can mutate tables/QRs (mirrors the API's tables:write gate). */
  protected canManage = computed(() => {
    const role = this.auth.session()?.role
    return role === 'manager' || role === 'owner'
  })

  async ngOnInit() {
    await this.reload()
  }

  async reload() {
    this._loading.set(true)
    this._error.set(null)
    try {
      this._boards.set(await this.tables.loadBoard())
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to load floor.')
    } finally {
      this._loading.set(false)
    }
  }

  selectTable(t: DiningTable) {
    this.selected.set(t)
    void this.loadQr(t.id)
  }

  private async loadQr(tableId: string) {
    try {
      this._qrCodes.set(await this.tables.listQr(tableId))
    } catch {
      this._qrCodes.set([])
    }
  }

  async generateQr(t: DiningTable) {
    try {
      await this.tables.createQr(t.id)
      await this.loadQr(t.id)
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to generate QR.')
    }
  }

  async addTable() {
    const label = prompt('Table label?')
    if (!label) return
    try {
      const boards = this._boards()
      const floorId = boards[0]?.id ?? null
      await this.tables.createTable({ floorId, label, seats: 2, posX: 20, posY: 20 })
      await this.reload()
    } catch (e) {
      this._error.set(e instanceof Error ? e.message : 'Failed to add table.')
    }
  }
}
