# Fulala — Canon

*One page. What Fulala is, the model everything else is built out of, and the laws a
change must satisfy. This is the **what**. `ARCHITECTURE.md` is the **how**.*
*Adapted for the Analog + NestJS + Effect.ts + XState stack.*

## Identity

1. **Fulala is one restaurant's operating system, not a menu website.** Guests order,
   staff cook and serve, money reconciles, and the whole day is legible afterwards.
2. **The command center is the product.** Everything else is an inlet or a tool. If a
   feature does not show up on `/admin`, it does not exist to the staff — and an order
   type that cannot be worked from there is a demo, not a channel.
3. **Showcase of the stack done well.** Analog's file-based routing and SSR, NestJS
   modules, Effect.ts typed IO edges, XState lifecycle machines. A dependency must beat
   the native thing on the record.

## The model — four order types, three tenders, one spine

The single most important distinction: an **order type** is how an order enters, a
**tender** is how it gets paid. They are independent axes. Qerko is a tender.

### Order types — how an order enters

| `orderType` | Guest's seat | What is different about it |
|---|---|---|
| `dine_in` | Scans the QR on table 7, orders, eats there | Bound to a table; fires to the kitchen immediately; may run a tab across rounds |
| `preorder` | Orders from home for 18:30, pays now, walks in and it is ready | Has a **fulfil time**; the kitchen must not start it now; payment precedes preparation |
| `delivery` | Orders to an address, pays now, a courier brings it | Address, courier, handoff; travel time is part of the promise |
| `retail` | Buys 2 packs of frozen dumplings | **Not cooked.** Stock-limited, not prep-limited; a pick ticket, no kitchen ticket |

`dine_in` and `preorder` may both be **collected at the counter**. That is `fulfilment:
eat_in | takeaway`, a flag on the order, not a fifth order type.

### Tenders — how it gets paid

| `tender` | When it settles | Note |
|---|---|---|
| `stripe` | At order time (preorder, delivery, retail) or at the table | Payment Element; webhook-confirmed, never client-confirmed |
| `qerko` | At the table, in the guest's own Qerko app | Czech dine-in default; the guest scans and pays without a waiter |
| `cash` | At the counter or the table, recorded by staff | Always available; the fallback when a rail is down |

**Law:** an order carries an `orderType` and a list of payments. Nothing in the kitchen,
on the board, or in the ledger branches on tender. A paid order is paid.

## The surfaces

| Surface | Who | What it is |
|---|---|---|
| `/t/[token]` | guest | QR dine-in ordering at a table |
| `/order` | guest | Preorder, delivery, and retail — order type chosen up front |
| order tracker + receipt | guest | Live state of their own order, with provenance |
| `/admin` | staff | **The command center** — everything happening, one screen |
| `/admin/board` (KDS) | kitchen | The prep queue, `dueAt`-ordered |
| `/admin/history` | manager | Rolling history + serving trends, ledger-backed |
| `/tv-*` | nobody | Signage on vertically-mounted webOS screens — an output device |

## The tools

Each has one job and writes into the one spine: **menu** (items, categories, modifiers),
**tables & floor plan**, **QR codes**, **stock** (retail SKUs), **staff & roles**,
**TV template editor**, **history & trends**, **reservations**, **site CMS** (story,
gallery, media). A tool that needs a second source of truth to do its job is a tool
designed wrong.

## Laws every change satisfies

4. **Server-authoritative pricing.** The client sends item ids and quantities. The server
   computes every price, tax, and total from the menu at that instant. A client-supplied
   amount is never trusted or stored.
5. **One order lifecycle, typed.** Every order type walks the same states and may skip
   one, never invent one. Illegal transitions throw.
6. **Every transition is appended to the hash-chained ledger** (`orderLedger` +
   `ledgerHead`). State is the fold of the ledger. Payments, refunds, and cancellations
   are ledger events like any other. History is a read, never a second table.
7. **Time is explicit.** Every order has `createdAt` and `dueAt`. `dine_in` is due now;
   `preorder` is due at its slot; `delivery` is due at slot minus travel; `retail` is due
   at collection. The board sorts by `dueAt`, and that is what makes the kitchen correct.
8. **Capacity refuses visibly.** A full slot, an 86'd item, a retail SKU at zero — the
   guest is told plainly, in their language, at the moment they choose. A silent accept
   that fails later is the failure mode.
9. **Trilingual, always** — Czech, English, Chinese. A guest-facing string with no
   translation is a bug.
10. **Roles gate mutations** — `owner | manager | waiter | kitchen`, enforced in the
    NestJS handler via Effect.ts, never only in the UI. The guest path is
    session-principal, unauthenticated.
11. **The TV surfaces are signage.** No cursor, no dimming, no interaction.

## Order of work

Each unit is whole: a guest can complete it end-to-end and a waiter can work it from the
command center.

| # | Phase | What it opens |
|---|---|---|
| 0 | Foundation | Monorepo, config, docs, postgres |
| 1 | Domain core | `Cents`, pricing/VAT, machines, ledger — pure TS |
| 2 | Backend skeleton | NestJS + Drizzle schema, migrations, seed |
| 3 | Auth | Users, sessions, hashing, roles |
| 4 | Orders + realtime | Order machine driver, ledger, Socket.io board |
| 5 | Frontend shell | Analog, routing, Effect.ts services, auth machine |
| 6 | Guest ordering | QR → session → cart → submit → tracker |
| 7 | Command center | KDS, tables/QR, history |
| 8 | Tools | Reservations, CMS, TV, canvas, membership |
| 9 | Harden | i18n, role matrix, idempotency, verify |

## Falsifiers

12. Dead if: staff go back to paper because the board is slower than shouting; a guest
    pays and the kitchen never sees it; the ledger and the bank disagree at close; or the
    stack showcase quietly becomes a pile of unprincipled dependencies.
