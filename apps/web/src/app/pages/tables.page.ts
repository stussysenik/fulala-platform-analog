import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-tables',
  standalone: true,
  template: `<section class="py-10"><h1 class="text-3xl font-bold">Tables &amp; QR</h1><p class="mt-2 text-ink/60">Floor plan — Phase 7.</p></section>`,
})
export default class TablesPage {}
