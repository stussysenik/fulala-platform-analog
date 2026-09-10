import { provideHttpClient, withFetch, withInterceptorsFromDi } from '@angular/common/http'
import { type ApplicationConfig, provideZoneChangeDetection } from '@angular/core'
import { provideClientHydration } from '@angular/platform-browser'
import { provideFileRouter } from '@analogjs/router'

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Analog auto-discovers every *.page.ts under src/app/pages/ as a route.
    // Each page declares its own meta (title, guards) via `export const routeMeta = defineRouteMeta({...})`.
    provideFileRouter(),
    provideClientHydration(),
    // HttpClient with fetch + DI interceptors (auth interceptor attaches session).
    provideHttpClient(withFetch(), withInterceptorsFromDi()),
  ],
}
