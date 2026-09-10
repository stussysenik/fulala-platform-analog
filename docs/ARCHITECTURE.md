# Fulala — Architecture

*How the Analog + NestJS + Effect.ts + XState platform actually works. This is the
"how" companion to `CANON.md` (the "what"). `DECISIONS.md` is the binding decision log.*

## 0. One-paragraph mental model

An **Analog** frontend and a **NestJS** backend share **one pure-TypeScript domain core**
(`@fulala/domain`). Guests scan a table QR → a table-scoped session opens → orders flow
through **one XState lifecycle machine** → the kitchen board and the guest's status view
update live over a **Socket.io** gateway → payment settles through an **Effect.ts** typed
IO edge with idempotent capture. Money is always integer `Cents`; VAT is one config value
(12% default, inclusive). Every order transition is appended to a hash-chained ledger.

```mermaid
flowchart TD
    subgraph Clients [Presentation — thin, logic-free]
        WEB["apps/web · Analog<br/>guest + staff + TV surfaces"]
    end
    subgraph Shared [packages — headless core]
        DOM["@fulala/domain<br/>XState machines + pure pricing/VAT/ledger"]
        CFG["@fulala/config<br/>tsconfig · uno.config · lint"]
    end
    subgraph Backend [apps/api — ONE NestJS]
        REST[REST handlers<br/>authoritative: assertTransition + recompute]
        WS[Socket.io gateway<br/>board · table · order rooms]
        FX[Effect.ts services<br/>DB · Auth · PaymentProvider · Hash]
        DB[(Postgres + Drizzle)]
        PAY[(Payment gateway<br/>stub in local)]
    end
    WEB -->|HTTP + WS| DOM
    WEB -->|HTTP| REST
    WEB <-->|socket.io| WS
    REST --> FX
    WS --> FX
    FX --> DB
    FX --> PAY
```

---

## 1. Data layer — the canonical schema

Full schema lives in `apps/api/src/db/schema.ts` (Drizzle + PostgreSQL); shared literal
unions in `@fulala/domain/src/types`, mirrored as `as const` arrays so schema and domain
can never drift.

**Core tables:** `stores`, `users`, `sessions`, `categories`, `menuItems`, `orders`,
`orderLines`, `payments`, `orderLedger`, `ledgerHead`, `orderCounters`, `printJobs`,
`tables`, `floorPlans`, `qrCodes`, `tableSessions`, `reservations`, `galleryImages`,
`tvScreens`, `displaySections`, `canvasDocs`, `members`, `memberTransactions`,
`achievements`, `eventPackages`, `cateringMenus`, `schoolMeals`, `layouts`, `menuAudit`,
`settings`.

**Key field designs:**
- `orders`: `orderNumber`, `source: 'qr'|'online'|'staff'`, `fulfilment: 'eat_in'|'takeaway'`,
  `status` (lifecycle), `tableId?`, `sessionId?`, `subtotal/tax/total` (Cents),
  `vatSnapshot:{rate,mode}`, `isOpen`, `stateVersion`, `paymentStatus`, lifecycle
  timestamps, `dayKey` (Prague-local).
- `orderLines`: `orderId`, `menuItemId`, **snapshotted** `name`/`unitPrice`/`options`/`vatRate`,
  `lineSubtotal/lineTax/lineTotal` (Cents), `sortOrder`. Snapshots survive menu edits/deletes.
- `vatConfig`: singleton `{rate:0.12, mode:'inclusive'}` — the *only* place VAT lives.

**Indexes that carry the realtime load:** `orders.by_active(isOpen,createdAt)` (KDS board),
`orders.by_session(sessionId,status)` (guest cart/status), `orders.by_table(tableId,createdAt)`,
`orders.by_order_number` (public status), `orders.by_day(dayKey,status)` (reporting),
`orderLines.by_order(orderId,sortOrder)`, `menuItems.by_category(categoryId,sortOrder)`,
`qrCodes.by_code`, `tableSessions.by_table_open(tableId,isOpen)`, `payments.by_intent`.

**Money & VAT mechanics:** line tax is summed from **rounded per-line values** (not
round-at-end) so every receipt line reconciles. `vatRate = item.vatRateOverride ??
vatConfig.rate`, snapshotted per line → mixed-rate orders are itemizable and correct.

---

## 2. State layer — one lifecycle, typed edges

`@fulala/domain` (pure TS, **zero** Angular/NestJS/DOM imports) exports machine
definitions + pure functions; never running actors, never a concrete payment provider.

**Order machine (XState v5, parallel regions):**
- `lifecycle` region: `pending → confirmed → preparing → ready → served → completed`,
  `collected` (takeout terminal), `cancelled` from any pre-completion. Transitions sourced
  from a data adjacency map (`ALLOWED_TRANSITIONS`) so exhaustive tests survive.
- `payment` region (parallel): `unpaid → settled`, driven by events from the payment
  machine. `COMPLETE` guarded by `paymentSettled`.
- Exhaustive `never` guards on every status→UI mapping → adding a status without handling
  it is a compile error.

**Table-session machine:** `scanned → ordering ⟳(idle timer) → closed | abandoned`. Holds
`guestTokens[]` (multi-device, one shared bill) + `orderIds[]`.

**Payment machine + Effect.ts:** `requires_payment → authorizing → authorized → capturing →
captured → completed`, `failed`/`refunded` branches. The IO is a `PaymentProvider` Effect
service with a **typed error channel** (`GatewayError | DeclinedError | NetworkError`);
a NestJS handler runs `Effect.runPromiseExit`, maps the result to `OK|DECLINED|ERROR`, and
**never throws on business failure**. A `StubPaymentProvider` Layer makes the full pay-via-QR
loop demonstrable on localhost.

**Authority split:** client actors are optimistic (cart edits, instant status moves); NestJS
is authoritative (re-reads `from` from the DB, runs `assertTransition` + `stateVersion`,
recomputes all money, owns order numbers). Drift reconciles via a top-level `SERVER.SYNC`
event fed by the Socket.io subscription.

---

## 3. Sync layer — the realtime nervous system

**Socket.io gateway** (`apps/api/src/realtime`) with per-surface rooms:
- Guest menu/cart → REST `menu.list`, `orders.getCart(sessionId)`. Cart is **local state**
  until first persist (instant, zero round-trips), then promoted to a server cart for multi-device.
- Guest status → `orders.getPublicStatus(orderNumber)` — no PII. Live via the `order:${id}` room.
- KDS board → `orders.liveBoard()` — one range scan, grouped client-side; broadcast on the
  `board` room whenever an order transitions.
- Stats strip → reads the `dailyStats` rollup (O(1)), not a table scan.
- Tables+QR dashboard → `tables.list`, `qrCodes.listLive`, `tableSessions.listActive`.

**Optimistic updates:** add-to-cart and advance-status patch the local query cache for snappy
UX; NestJS reconciles to authoritative truth and auto-rolls back on rejection. **Never**
optimistic for money — payment truth arrives via webhook.

**Concurrency:** `advanceStatus({id, expectedVersion})` — first writer bumps `stateVersion`;
the loser gets `STALE`, rolls back, snaps to the winner's state.

**Payment idempotency (survives retries/duplicate callbacks):** `webhookEvents` is a dedupe
ledger keyed `(provider,eventId)`; the webhook handler no-ops if the event was seen, runs in
one transaction, and applies a `RANK` monotonic guard against out-of-order delivery.
`idempotencyKey = ${orderId}:${attempt}` is also sent to the gateway.

**QR scan → session:** `openSessionFromScan({code, sessionId})` is idempotent per
`(session,code)`, bumps `scansCount` (live on dashboard), and opens/reuses a table-scoped
`tableSession` so every order from that scan is bound to the table.

---

## 4. Effect.ts — the typed IO edge

Every side effect in the NestJS backend is an `Effect` program. Services are `Layer`s
injected through NestJS's DI at the boundary (`main.ts` runs the live layer).

| Service (Context.Tag) | Responsibility | Live layer |
|---|---|---|
| `DbService` | Drizzle query builder, transactions | `DbServiceLive` (postgres pool) |
| `AuthService` | verifyPassword, hashPassword, session issue/verify | `AuthServiceLive` (Argon2id) |
| `PaymentProvider` | authorize / capture / refund | `StubPaymentProvider` (live = Stripe) |
| `LedgerService` | append hash-chained event, read head | `LedgerServiceLive` |
| `RealtimeService` | emit to socket rooms | `RealtimeServiceLive` (io server) |

Errors are **typed** (`ApiError`, `AuthError`, `GatewayError`, `DeclinedError`,
`NetworkError`, `NotFoundError`, `ConflictError`) and carried in the Effect `E` channel —
a handler maps each to an HTTP status and never throws on business failure. `Schema.TaggedError`
gives each a discriminator + structured payload for free.

---

## 5. Presentation layer — Analog

**Routes** (file-based, `src/app/pages`): `index`, `menu`, `story`, `gallery`,
`reservations`, `contact`, `order/` (preorder/delivery/retail), `t/[token]` (QR dine-in),
`[slug]` (TV signage), `admin/` (command center + all admin surfaces).

**Component↔state contract:** components bind to (a) a REST/Effect service call, (b) an
XState actor snapshot, (c) `@fulala/domain` pure functions for derivation — and emit only
intents. Zero money math / transition rules in components.

**Effect.ts on the client:** `ApiService`, `AuthService`, `StorageService`, `RealtimeService`
are client-side `Layer`s (fetch + localStorage + socket.io-client). XState `invoke` runs
`Effect.runPromiseExit` against the live layer — machines never touch fetch/storage directly.

---

## 6. Execution sequence

See `PLAN.md` for the phased checklist. Each phase ends green + working, never mid-edit.
Build order: Foundation → Domain core → Backend skeleton → Auth → Orders+realtime →
Frontend shell → Guest ordering → Command center → Tools → Harden.
