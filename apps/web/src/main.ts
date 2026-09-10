import 'zone.js'
// UnoCSS runtime — the vite plugin rewrites this import into the generated
// utility stylesheet at build time. Must be the canonical `uno.css` id: the
// plugin's virtual-entry alias only matches `uno.css` / `virtual:uno.css`,
// so any other id (e.g. `virtual:unocss`) silently resolves to nothing and no
// CSS is emitted. Imported before any component so styles are present at first paint.
import 'uno.css'
import { bootstrapApplication } from '@angular/platform-browser'
import { AppComponent } from './app/app.component'
import { appConfig } from './app/app.config'

bootstrapApplication(AppComponent, appConfig).catch(err => console.error(err))
