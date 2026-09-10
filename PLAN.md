# Fulala Platform — Analog Rebuild Plan

Faithful port of `fulala-platform` (Convex/SvelteKit) + `fulala-platform-nuxt` (Nuxt)
into **one monorepo** at this directory: **Analog + NestJS + Effect.ts + XState +
Drizzle/PostgreSQL + Socket.io**.

The Nuxt app already implements the target architecture (Effect.ts services, XState
machines, Drizzle schema). The Convex app holds the domain source of truth
(`docs/CANON.md`, `docs/ARCHITECTURE.md`). This plan ports both faithfully.

---

## Stack

| Concern | Choice | Why |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | Matches existing repo shape; `@fulala/*` packages |
| Frontend | **Analog** (Angular meta-framework) | File-based routing, SSR/SSG, Vite — the requested analog |
| Backend | **NestJS** | Requested; modular, DI, first-class WebSocket support |
| Database | **PostgreSQL + Drizzle ORM** | Production-grade, ACID, multi-user; Drizzle mirrors the existing Nuxt schema closely |
| State machines | **XState v5** | Order lifecycle, payment, table-session, auth — already proven in Nuxt |
| IO / side effects | **Effect.ts** | Typed error channels, `Layer` injection, payment edge — already proven in Nuxt |
| Realtime | **Socket.io** gateway | KDS board + order tracker live from day one |
| Styling | **UnoCSS** + CSS custom properties | Ported from existing `tokens.css` |
| Money | Branded `Cents` (integer haléř) | No float drift; compile-error on dollars/cents mixups |
| Tax | VAT inclusive, 12% default, singleton `vatConfig` | CZ food rate; snapshotted per-line for history stability |

---

## Architecture

```
fulala-platform-analog/
├── apps/
│   ├── web/                       # ANALOG frontend (file-based routes)
│   │   └── src/app/
│   │       ├── pages/             # index, menu, story, gallery, reservations, contact
│   │       ├── order/             # preorder / delivery / retail chooser
│   │       ├── t/[token]/         # QR dine-in ordering
│   │       ├── [slug]/            # TV signage (webOS)
│   │       ├── admin/             # command center + all admin surfaces
│   │       │   ├── board/         # KDS
│   │       │   ├── seating/       # tables / floor plan / QR
│   │       │   ├── history/       # ledger-backed
│   │       │   └── ...            # 40+ admin pages
│   │       ├── components/        # presentational
│   │       ├── services/          # Effect.ts: Api, Auth, Realtime(ws), Storage
│   │       └── machines/          # XState: auth, order, cart, ui
│   │
│   └── api/                       # NESTJS backend
│       └── src/
│           ├── main.ts            # bootstrap + ws adapter
│           ├── app.module.ts
│           ├── realtime/          # Socket.io gateway + rooms (board, table, order)
│           ├── db/                # Drizzle schema + migrations + seed
│           ├── auth/              # Effect.ts auth, PBKDF2/Argon2id, roles, sessions
│           ├── menu/              # categories, items, modifiers
│           ├── orders/            # order machine driver, ledger, transitions, payments stub
│           ├── payments/          # Effect.ts PaymentProvider edge + webhookEvents dedupe
│           ├── tables/            # floor plan, tables, QR provision/scan, table-sessions
│           ├── reservations/
│           ├── cms/               # media, gallery, story
│           ├── tv/                # TV screens + display sections
│           └── domain/            # thin wrapper over @fulala/domain
│
├── packages/
│   ├── domain/                    # @fulala/domain — PURE TS, zero framework deps
│   │   └── src/
│   │       ├── money/            # Cents branded type, Money arithmetic
│   │       ├── tax/              # VAT config, inclusive/exclusive, per-line snapshot
│   │       ├── pricing/          # server-authoritative line + totals computation
│   │       ├── order/            # order XState machine + ALLOWED_TRANSITIONS + guards
│   │       ├── payment/          # payment XState machine
│   │       ├── table-session/    # table-session XState machine
│   │       ├── ledger/           # hash-chained ledger (pure, unit-tested)
│   │       ├── validation/       # option-group / transition validation
│   │       └── types/            # shared literal unions + interfaces
│   │
│   ├── ui/                        # @fulala/ui — shared presentational (Angular) components
│   └── config/                    # @fulala/config — tsconfig, uno.config, lint
│
├── docs/
│   ├── CANON.md                   # what Fulala is + the laws (ported from source)
│   ├── ARCHITECTURE.md            # how it works (ported + adapted to NestJS)
│   └── DECISIONS.md               # decision log, dated
│
├── openspec/                      # change proposals + capability specs
├── docker-compose.yml             # postgres for local dev
├── package.json                   # pnpm root
├── pnpm-workspace.yaml
└── turbo.json
```

**Authority split** (unchanged from source architecture): the client actors are
optimistic (cart edits, instant status moves); NestJS is authoritative — re-reads
`from` from DB, runs `assertTransition` + `stateVersion` OCC, recomputes all money,
owns order numbers. Drift reconciles via `SERVER.SYNC` over the WebSocket.

---

## Domain model (ported from `docs/CANON.md` + Nuxt schema)

- **Order types** (how it enters): `dine_in` · `preorder` · `delivery` · `retail`
- **Tenders** (how it's paid): `stripe` · `qerko` · `cash` — independent axis of order type
- **Fulfilment** flag: `eat_in` · `takeaway` (not a 5th type)
- **Roles** (gate mutations server-side): `owner` · `manager` · `waiter` · `kitchen`
- **Lifecycle**: `pending → confirmed → preparing → ready → served/collected`, `cancelled` from any pre-completion; `completed` guarded on payment settlement
- **Ledger**: hash-chained (`orderLedger` + `ledgerHead`), state is the fold of the ledger
- **Money**: integer `Cents`; VAT inclusive 12% default, snapshotted `{rate,mode}` per line
- **Time**: every order has `createdAt` + `dueAt`; board sorts by `dueAt`; urgency bands
- **i18n**: `cs` · `en` · `zh` · `de` (trilingual guest-facing minimum)

Core tables (ported from Nuxt Drizzle schema): `stores`, `users`, `sessions`,
`categories`, `menuItems`, `orders`, `orderLines`, `payments`, `orderLedger`,
`ledgerHead`, `orderCounters`, `printJobs`, `tables`, `floorPlans`, `qrCodes`,
`tableSessions`, `reservations`, `galleryImages`, `tvScreens`, `displaySections`,
`canvasDocs`, `members`, `memberTransactions`, `achievements`, `eventPackages`,
`cateringMenus`, `schoolMeals`, `layouts`, `menuAudit`, `settings`.

---

## Phasing — each phase ends green + working, never mid-edit

**Phase 0 — Foundation** ▸ monorepo scaffold, root config, `packages/config`,
`docker-compose` postgres, `docs/CANON.md` + `ARCHITECTURE.md` ported, `.gitignore`.
*Proof:* `pnpm install` clean, `docker-compose up` db reachable.

**Phase 1 — Domain core** ▸ `packages/domain`: `Cents`, VAT config, pricing engine,
order/payment/table-session XState machines, hash-chained ledger, validation — all
pure TS with vitest unit tests. *Proof:* `turbo run test` green; machines exhaustive.

**Phase 2 — Backend skeleton** ▸ NestJS app boots, Drizzle schema ported from Nuxt,
migrations generate + apply, seed (menu + seating + QR), Effect.ts DB layer.
*Proof:* API serves `/health`, seeded menu returns over HTTP.

**Phase 3 — Auth** ▸ users/sessions, PBKDF2/Argon2id hashing, Effect.ts AuthService,
role guards, cookie sessions, WS auth handshake. *Proof:* login → role-gated route works.

**Phase 4 — Orders API + realtime** ▸ orders module drives the order machine,
server-authoritative pricing + `assertTransition` + `stateVersion`, hash-chained ledger,
Socket.io gateway broadcasts order events to board/table/order rooms, payments stub.
*Proof:* place order via API → appears live on a board subscriber; illegal transition rejected.

**Phase 5 — Frontend shell** ▸ Analog app boots, file-based routing, UnoCSS, Effect.ts
services (Api/Auth/Realtime/Storage), XState auth machine, admin layout + login.
*Proof:* boot web, log in as owner, see the command-center shell.

**Phase 6 — Guest ordering** ▸ QR scan → table session → menu browser → cart → submit →
live tracker; order-ahead (preorder/delivery/retail) chooser. *Proof:* full dine-in QR loop
on localhost (scan → order → board → status).

**Phase 7 — Command center** ▸ KDS board (`dueAt`-ordered, urgency bands, live), tables +
floor-plan + QR dashboard (generate/rotate/print), order management, history + ledger.
*Proof:* complete an order end-to-end from the KDS; reconcile ledger.

**Phase 8 — Tools** ▸ reservations, CMS (media/gallery/story), TV signage editor +
`/[slug]` renderer, canvas/visual builder, membership + game, print queue.
*Proof:* each tool works against the one spine.

**Phase 9 — Harden + verify** ▸ trilingual i18n pass, role matrix exhaustive, payment
idempotency + `webhookEvents` dedupe, `turbo run check test lint` green, localhost
demo script, `openspec validate`.

---

## Build laws (carried from source `CLAUDE.md`)

- Server-authoritative pricing — client sends ids/qty only; server computes all money.
- One lifecycle, typed — illegal transitions throw; exhaustive `never` guards.
- Money is load-bearing from commit one — integer Cents, no floats.
- Surgical minimalism — fit before build; grep for the seam first.
- A phase ends green, never mid-edit; land at a checkbox.
