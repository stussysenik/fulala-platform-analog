import { Component } from '@angular/core'
import { defineRouteMeta } from '@analogjs/router'
import { TablesBoardComponent } from '../features/command-center/components/tables-board.component'

export const routeMeta = defineRouteMeta({})

@Component({
  selector: 'app-tables-page',
  standalone: true,
  imports: [TablesBoardComponent],
  template: `<section class="py-6"><app-tables-board /></section>`,
})
export default class TablesPage {}
