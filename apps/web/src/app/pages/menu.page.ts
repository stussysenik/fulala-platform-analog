import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-menu',
  standalone: true,
  template: `<section class="py-10"><h1 class="text-3xl font-bold">Menu</h1><p class="mt-2 text-ink/60">Guest ordering — Phase 6.</p></section>`,
})
export default class MenuPage {}
