import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <h1 class="text-5xl font-bold text-brand">404</h1>
      <p class="text-ink/70">That page is not on the menu.</p>
      <a routerLink="/" class="btn-brand">Back home</a>
    </section>
  `,
})
export default class NotFoundPage {}
