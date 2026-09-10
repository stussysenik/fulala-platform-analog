import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { defineRouteMeta } from '@analogjs/router'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="flex flex-col items-center justify-center gap-6 py-20 text-center">
      <h1 class="text-5xl font-bold tracking-tight">Fulala</h1>
      <p class="max-w-md text-lg text-ink/70">
        Order at the table, track your food in the kitchen, run the floor — one platform.
      </p>
      <div class="flex gap-3">
        <a routerLink="/menu" class="btn-brand">View menu</a>
        <a routerLink="/login" class="btn-ghost">Staff sign in</a>
      </div>
    </section>
  `,
})
export default class HomePage {}
