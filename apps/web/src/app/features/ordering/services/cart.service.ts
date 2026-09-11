/**
 * CartService — bridges the XState cart machine to Angular. It owns the actor
 * (singleton, providedIn: 'root') and exposes a `state` signal that mirrors the
 * machine's snapshot, plus intent methods that forward events to the actor.
 *
 * Components never touch the machine directly — they call intents and read the
 * state signal. This keeps every component a pure view of one statechart.
 */

import { Injectable, inject, signal, computed } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import { createActor, getInitialSnapshot } from 'xstate'
import { createCartMachine, cartDisplayTotal, cartItemCount } from '../state/cart.machine'
import type { CartContext, CreateOrderDto, SubmitDeps } from '../state/cart.machine'
import type { CartEvent, AddItemInput } from '../state/cart.machine'
import type { OrderType, Fulfilment, OrderView } from '../models/ordering.model'
import { OrderService } from './order.service'

@Injectable({ providedIn: 'root' })
export class CartService {
  private orderService = inject(OrderService)

  /** The machine's snapshot, mirrored into a signal for Angular reactivity. */
  private readonly _state = signal(getInitialSnapshot(createCartMachine(this.deps)))
  private actor = createActor(createCartMachine(this.deps))

  constructor() {
    // Seed the signal with the actor's initial snapshot, then mirror every
    // subsequent snapshot into the signal so Angular reacts to state changes.
    this._state.set(this.actor.getSnapshot())
    this.actor.subscribe(snapshot => this._state.set(snapshot))
    this.actor.start()
  }

  /** Public read-only view of machine state. */
  readonly state = this._state.asReadonly()

  /** The current cart lines. */
  readonly lines = computed(() => this._state().context.lines)

  /** Display-only running total (Cents) from menu prices — never the charge. */
  readonly displayTotal = computed(() => cartDisplayTotal(this._state().context.lines))

  /** Total item count — drives the nav badge. */
  readonly itemCount = computed(() => cartItemCount(this._state().context.lines))

  /** True once an order has been placed (server-authoritative money returned). */
  readonly placedOrder = computed(() => this._state().context.placedOrder)

  /** True while submitting. */
  readonly submitting = computed(() => this._state().matches('submitting'))

  /** True in the placed state. */
  readonly placed = computed(() => this._state().matches('placed'))

  /** True in the error state. */
  readonly hasError = computed(() => this._state().matches('error'))

  readonly error = computed(() => this._state().context.error)

  /** True in the reviewing state. */
  readonly reviewing = computed(() => this._state().matches('reviewing'))

  /** The deps the machine's invoked actors need — a getter so it reads orderService after construction. */
  private get deps(): SubmitDeps {
    return {
      buildDto: (ctx: CartContext): CreateOrderDto => ({
        orderType: ctx.orderType,
        fulfilment: ctx.fulfilment,
        source: 'online',
        customerName: ctx.customerName,
        customerPhone: ctx.customerPhone,
        lines: ctx.lines.map(l => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          options: l.options,
          note: l.note,
        })),
      }),
      submit: (dto: CreateOrderDto): Promise<OrderView> =>
        firstValueFrom(this.orderService.createOrder(dto)),
    }
  }

  private send(event: CartEvent) {
    this.actor.send(event)
  }

  // ── Intent methods ─────────────────────────────────────────────────────────

  addItem(input: AddItemInput) {
    this.send({ type: 'ADD_ITEM', input })
  }

  removeItem(menuItemId: string) {
    this.send({ type: 'REMOVE_ITEM', menuItemId })
  }

  updateQty(menuItemId: string, quantity: number) {
    this.send({ type: 'UPDATE_QTY', menuItemId, quantity })
  }

  setOption(menuItemId: string, options: Record<string, string[]>) {
    this.send({ type: 'SET_OPTION', menuItemId, options })
  }

  setNote(menuItemId: string, note: string) {
    this.send({ type: 'SET_NOTE', menuItemId, note })
  }

  setOrderType(orderType: OrderType) {
    this.send({ type: 'SET_ORDER_TYPE', orderType })
  }

  setFulfilment(fulfilment: Fulfilment) {
    this.send({ type: 'SET_FULFILMENT', fulfilment })
  }

  setCustomer(name?: string, phone?: string) {
    this.send({ type: 'SET_CUSTOMER', name, phone })
  }

  goToReview() {
    this.send({ type: 'GO_TO_REVIEW' })
  }

  backToBrowse() {
    this.send({ type: 'BACK_TO_BROWSE' })
  }

  submit() {
    this.send({ type: 'SUBMIT' })
  }

  reset() {
    this.send({ type: 'RESET' })
  }
}
