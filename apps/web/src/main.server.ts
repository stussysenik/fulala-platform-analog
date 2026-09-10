import '@angular/platform-server/init'
import 'zone.js'
import { enableProdMode } from '@angular/core'
import { type BootstrapContext, bootstrapApplication } from '@angular/platform-browser'
import { renderApplication } from '@angular/platform-server'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { AppComponent } from './app/app.component'
import { appConfig } from './app/app.config'

if (import.meta.env.PROD) enableProdMode()

// The Analog nitro SSR renderer imports this module's default export and calls
// it as render(url, document, { req, res }). We ignore req/res (the app is
// stateless w.r.t. the request) and return the rendered HTML string.
//
// On the server, bootstrapApplication requires a BootstrapContext (the platform
// ref) as its third argument — without it Angular throws NG0401 (PLATFORM_NOT_FOUND).
// renderApplication passes that context to its bootstrap factory; we forward it.
export default async function render(
  url: string,
  document: string,
  _ctx: { req: IncomingMessage; res: ServerResponse },
): Promise<string> {
  const html = await renderApplication(
    (context: BootstrapContext) => bootstrapApplication(AppComponent, appConfig, context),
    {
      document,
      url,
    },
  )
  return html
}
