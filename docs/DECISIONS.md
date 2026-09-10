# Fulala — Decision Log

*One line per decision, one line of why. An `agreed` decision is not reopened; a
`contested` one is not assumed. Dated. This is the only memory — conversation history
is assumed lost between sessions.*

## Stack

| Date | Decision | Status | Why |
|---|---|---|---|
| 2026-09-10 | **Analog** for the frontend (not SvelteKit/Nuxt) | agreed | Requested target stack; file-based routing + SSR/SSG + Vite, Angular meta-framework |
| 2026-09-10 | **NestJS** for the backend (not Convex) | agreed | Requested; modular DI, first-class WebSocket support |
| 2026-09-10 | **Effect.ts** for every IO boundary | agreed | Typed error channels + `Layer` composition; payment edge, auth, DB, external calls |
| 2026-09-10 | **XState v5** for all lifecycle/state | agreed | Order, payment, table-session, auth, cart, board — parallel regions, exhaustive guards |
| 2026-09-10 | **PostgreSQL + Drizzle ORM** | agreed | Production-grade ACID + multi-user; Drizzle mirrors the existing Nuxt schema closely |
| 2026-09-10 | **Socket.io** for realtime from day one | agreed | KDS board + order tracker live; rooms per board/table/order |
| 2026-09-10 | **UnoCSS** + CSS custom properties | agreed | Ported from existing `tokens.css`; theming stays pure CSS |
| 2026-09-10 | Money = branded integer **Cents** | agreed | No float drift; compile-error on dollars/cents mixups |
| 2026-09-10 | VAT inclusive, **12% default**, singleton `vatConfig` | agreed | CZ food rate; snapshotted per-line for history stability |

## Domain

| Date | Decision | Status | Why |
|---|---|---|---|
| 2026-09-10 | One order lifecycle, typed, exhaustive | agreed | `pending→confirmed→preparing→ready→served/collected`, `cancelled` from any pre-completion; illegal transitions throw |
| 2026-09-10 | Hash-chained ledger (`orderLedger` + `ledgerHead`) | agreed | State is the fold of the ledger; history is a read |
| 2026-09-10 | Server-authoritative pricing | agreed | Client sends ids/qty only; server computes all money |
| 2026-09-10 | `stateVersion` optimistic-concurrency token | agreed | Stops two staff double-advancing the same order |
| 2026-09-10 | Separate `orderLines` table (not embedded array) | agreed | Adding one item patches one row; per-line VAT snapshot; price-stable history |
