import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-kitchen',
  standalone: true,
  template: `<section class="py-10"><h1 class="text-3xl font-bold">Kitchen display</h1><p class="mt-2 text-ink/60">KDS — Phase 7.</p></section>`,
})
export default class KitchenPage {}
