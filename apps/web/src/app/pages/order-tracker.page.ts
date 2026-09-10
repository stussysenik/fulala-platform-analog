import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-order-tracker',
  standalone: true,
  template: `<section class="py-10"><h1 class="text-3xl font-bold">Order status</h1><p class="mt-2 text-ink/60">Live tracker — Phase 6.</p></section>`,
})
export default class OrderTrackerPage {}
