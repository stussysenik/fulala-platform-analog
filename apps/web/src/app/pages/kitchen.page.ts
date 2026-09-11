import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'
import { KitchenBoardComponent } from '../features/command-center/components/kitchen-board.component'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-kitchen-page',
  standalone: true,
  imports: [KitchenBoardComponent],
  template: `<section class="py-6"><app-kitchen-board /></section>`,
})
export default class KitchenPage {}
