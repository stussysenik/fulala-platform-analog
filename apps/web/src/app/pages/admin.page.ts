import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-admin',
  standalone: true,
  template: `<section class="py-10"><h1 class="text-3xl font-bold">Admin</h1><p class="mt-2 text-ink/60">Tools — Phase 8.</p></section>`,
})
export default class AdminPage {}
