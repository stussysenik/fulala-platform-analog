# Fulala — Unified Platform (Analog)

One monorepo for the Fulala restaurant platform: the public website, the live menu,
QR ordering, admin command center, KDS board, and TV signage — all on a single
**NestJS** backend with a shared **Effect.ts + XState** domain core, served by an
**Analog** frontend.

This is a faithful port of the Fulala platform (originally SvelteKit + Convex) onto
**Analog + NestJS + Effect.ts + XState + Drizzle/PostgreSQL + Socket.io**.

## Stack

| Concern | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Frontend | Analog (Angular meta-framework) |
| Backend | NestJS |
| Database | PostgreSQL + Drizzle ORM |
| State machines | XState v5 |
| IO / side effects | Effect.ts |
| Realtime | Socket.io |
| Styling | UnoCSS + CSS custom properties |
| Money | Branded integer `Cents` |

## What's here

```
apps/
  web/      # Analog frontend — guest + staff + TV surfaces
  api/      # NestJS backend — authoritative lifecycle, Effect.ts edges, Socket.io
packages/
  domain/   # @fulala/domain — pure TS core (machines, pricing, ledger, VAT)
  config/   # @fulala/config — shared tsconfig + uno.config
docs/
  CANON.md        # what Fulala is + the laws
  ARCHITECTURE.md # how it works
  DECISIONS.md    # dated decision log
```

## Domain model

- **Order types** (how it enters): `dine_in` · `preorder` · `delivery` · `retail`
- **Tenders** (how it's paid): `stripe` · `qerko` · `cash` — independent axis
- **Roles** (gate mutations): `owner` · `manager` · `waiter` · `kitchen`
- **Lifecycle**: `pending → confirmed → preparing → ready → served/collected`, `cancelled`
- **Ledger**: hash-chained (`orderLedger` + `ledgerHead`); state is its fold
- **Money**: integer `Cents`; VAT inclusive 12% default, snapshotted per line

## Getting started

```bash
# 1. Install
pnpm install

# 2. Start postgres
docker compose up -d

# 3. Configure
cp .env.example .env

# 4. Migrate + seed
pnpm db:migrate
pnpm db:seed

# 5. Run (both apps)
pnpm dev
```

- Frontend: http://localhost:4200
- Backend: http://localhost:3000

## Build laws

- Server-authoritative pricing — client sends ids/qty only; server computes all money.
- One lifecycle, typed — illegal transitions throw; exhaustive `never` guards.
- Money is load-bearing from commit one — integer `Cents`, no floats.
- Surgical minimalism — fit before build; grep for the seam first.
- A phase ends green, never mid-edit; land at a checkbox.

## License

Private.
