/**
 * Seed the database — faithful port of the Nuxt `server/db/seed.ts`.
 *
 * Populates: default store, production menu (7 categories, 60+ items), staff
 * users, gallery, TV screens + display sections, floor plans + tables + QR codes,
 * business settings, and a spread of test orders across every lifecycle status so
 * the KDS board and dashboard have data on first boot.
 *
 * Money is stored as integer Cents. The seed prices are whole-CZK menu prices,
 * converted to cents here (×100) so the persisted values match the domain's
 * money invariant from the first row.
 *
 * Run with: pnpm db:seed
 */

import { randomBytes, scryptSync } from 'node:crypto'
import { getDb, closeDb } from './client.js'
import { SEED_CATEGORIES, SEED_MENU_ITEMS } from './full-menu.js'
import {
  stores,
  categories,
  menuItems,
  users,
  galleryImages,
  tvScreens,
  displaySections,
  floorPlans,
  diningTables,
  qrCodes,
  orders,
  orderLines,
  reservations,
  settings,
  payments,
  orderLedger,
  ledgerHead,
  sessions,
  loginAttempts,
  tableSessions,
  orderCounters,
  printJobs,
  type NewOrder,
  type NewOrderLine,
} from './schema.js'

const STORE_ID = 'store-main'

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10)
}

async function seed() {
  const now = Date.now()
  const { db } = getDb()

  // ── Reset (order matters for FKs; delete children first) ──────────────────
  await db.delete(orderLines)
  await db.delete(orders)
  await db.delete(payments)
  await db.delete(orderLedger)
  await db.delete(ledgerHead)
  await db.delete(sessions)
  await db.delete(loginAttempts)
  await db.delete(users)
  await db.delete(menuItems)
  await db.delete(categories)
  await db.delete(galleryImages)
  await db.delete(displaySections)
  await db.delete(tvScreens)
  await db.delete(qrCodes)
  await db.delete(tableSessions)
  await db.delete(diningTables)
  await db.delete(floorPlans)
  await db.delete(reservations)
  await db.delete(orderCounters)
  await db.delete(printJobs)
  await db.delete(settings)
  await db.delete(stores)

  // ── Store ─────────────────────────────────────────────────────────────────
  await db.insert(stores).values({
    id: STORE_ID,
    name: 'FULALA — Staré Město',
    slug: 'main',
    address: 'Kostečná 121/3, Staré Město, Prague',
    phone: '+420 123 456 789',
    timezone: 'Europe/Prague',
    currency: 'CZK',
    isActive: true,
    settings: {},
    createdAt: now,
    updatedAt: now,
  })

  // ── Categories ────────────────────────────────────────────────────────────
  await db.insert(categories).values(
    SEED_CATEGORIES.map(c => ({
      id: c.id,
      name: c.name,
      displayName: c.displayName,
      displayNameLocal: c.displayNameLocal,
      subtitle: c.subtitle,
      sortOrder: c.sortOrder,
      isActive: true,
      storeId: STORE_ID,
    })),
  )

  // ── Menu items (CZK → cents) ──────────────────────────────────────────────
  await db.insert(menuItems).values(
    SEED_MENU_ITEMS.map(it => ({
      id: it.id,
      name: it.name,
      description: null,
      price: it.price * 100, // cents
      categoryId: it.categoryId,
      isAvailable: true,
      archivedAt: null,
      sortOrder: 0,
      imageUrl: it.imageUrl ?? null,
      allergens: it.allergens,
      nameLocal: it.nameLocal,
      nameChinese: it.nameChinese,
      nameGerman: null,
      signatureEmoji: it.signatureEmoji,
      quantity: it.quantity,
      isSweet: it.isSweet,
      isFeatured: false,
      isGlutenFree: false,
      portionGrams: null,
      servingSize: null,
      priceTiers: null,
      itemCode: it.code,
      optionGroups: null,
      dietaryTags: it.dietaryTags,
      department: it.department,
      variants: it.variants ?? null,
      storeId: STORE_ID,
      createdAt: now,
      updatedAt: now,
    })),
  )

  // ── Staff users (password for all non-admin: fulala123) ───────────────────
  const staff = [
    { id: 'u-admin', email: 'admin@fulala.cz', name: 'Admin', role: 'owner', password: 'admin123' },
    { id: 'u-owner', email: 'owner@fulala.local', name: 'Owner', role: 'owner', password: 'fulala123' },
    { id: 'u-mgr', email: 'mgr@fulala.local', name: 'Manager', role: 'manager', password: 'fulala123' },
    { id: 'u-waiter', email: 'waiter@fulala.local', name: 'Waiter', role: 'waiter', password: 'fulala123' },
    { id: 'u-kitchen', email: 'kitchen@fulala.local', name: 'Kitchen', role: 'kitchen', password: 'fulala123' },
  ]
  await db.insert(users).values(
    staff.map(u => ({
      id: u.id,
      email: u.email,
      name: u.name,
      passwordHash: hashPassword(u.password),
      role: u.role,
      isActive: true,
      storeId: STORE_ID,
      createdAt: now,
      updatedAt: now,
    })),
  )

  // ── Gallery ───────────────────────────────────────────────────────────────
  const gallery = [
    { id: 'g-1', title: 'Shrimp Har Gow', category: 'food', url: '/food/kg225xv0rvfxrsqy67hq2h2nr588vekg.webp', sortOrder: 1 },
    { id: 'g-2', title: 'Pork & Cabbage Dumplings', category: 'food', url: '/food/kg28mw3jh58twq18r6kfn2dgk988tads.webp', sortOrder: 2 },
    { id: 'g-3', title: 'Beef & Onion Dumplings', category: 'food', url: '/food/kg2d29y0t9n3epmvh6572n4jxn88vx4z.webp', sortOrder: 3 },
    { id: 'g-4', title: 'Chicken Dumplings', category: 'food', url: '/food/kg2fz83g24dm7wnf9j2k6f4k4n88v54j.webp', sortOrder: 4 },
    { id: 'g-5', title: 'Beef Brisket Noodles', category: 'food', url: '/food/kg26r4yy41ptmx2vs6x6c85gm589aghw.webp', sortOrder: 5 },
    { id: 'g-6', title: 'Wangza Noodles', category: 'food', url: '/food/kg21fbb5rczayqdx8ppwptm7m988kf6j.webp', sortOrder: 6 },
    { id: 'g-7', title: 'Minced Pork Noodles', category: 'food', url: '/food/kg20fmzsn9fhmd6a94bhz2m2bn88tpcy.webp', sortOrder: 7 },
    { id: 'g-8', title: 'Chicken Pepper Noodles', category: 'food', url: '/food/kg252k00kxf58182kftdf2qa5d88txxh.webp', sortOrder: 8 },
    { id: 'g-9', title: 'Eggplant Noodles', category: 'food', url: '/food/kg2adn79299anmphffbqcjcndx88v9gv.webp', sortOrder: 9 },
    { id: 'g-10', title: 'Herbal Tea', category: 'drinks', url: '/food/kg27k88zjhchq3tx1f0f5p03jd89bq8q.webp', sortOrder: 10 },
    { id: 'g-11', title: 'House Lemonade', category: 'drinks', url: '/food/kg2cz9049qg6d59f2p1asvhazh89baqs.webp', sortOrder: 11 },
    { id: 'g-12', title: 'Coffee', category: 'drinks', url: '/food/kg239v8qfvbzrzrf7ketbwwczd89bn2a.webp', sortOrder: 12 },
    { id: 'g-13', title: 'Tsingtao Beer', category: 'drinks', url: '/food/kg293nzqq3hg9jb5235cm0n2nn89b9m6.webp', sortOrder: 13 },
    { id: 'g-14', title: 'Sweet Bao Custard', category: 'food', url: '/food/kg2b475791v8xt5n07n9qw02t188j7st.webp', sortOrder: 14 },
    { id: 'g-15', title: 'Cantonese Wontons', category: 'food', url: '/food/kg22wzmdwshp9kaxcnye5y0qmh88kzst.webp', sortOrder: 15 },
    { id: 'g-16', title: 'Golden Milk Bao', category: 'food', url: '/food/kg2bxn1y6nydynnyenem2cbyex88j9j0.webp', sortOrder: 16 },
  ]
  await db.insert(galleryImages).values(gallery.map(g => ({ ...g, createdAt: now })))

  // ── TV screens + display sections ─────────────────────────────────────────
  const tv = [
    { slug: 'tv-info', title: 'Welcome · FULALA', subtitle: 'Info board · always on', defaultCategory: null, season: 'evergreen' },
    { slug: 'tv-dumplings', title: 'Steamed Dumplings', subtitle: 'Předkrmy · Starters', defaultCategory: 'dumplings', season: 'evergreen' },
    { slug: 'tv-mains', title: 'Main Dishes', subtitle: 'Hlavní jídla', defaultCategory: 'mains', season: 'evergreen' },
    { slug: 'tv-drinks', title: 'Drinks & Beverages', subtitle: 'Nápoje', defaultCategory: 'drinks', season: 'evergreen' },
    { slug: 'tv-desserts', title: 'Desserts & Snacks', subtitle: 'Dezerty · Snacky', defaultCategory: 'desserts', season: 'evergreen' },
    { slug: 'tv-valentines', title: "Valentine's Special", subtitle: 'Den sv. Valentýna', defaultCategory: 'dumplings', season: 'valentines' },
  ]
  await db.insert(tvScreens).values(
    tv.map(s => ({
      slug: s.slug,
      title: s.title,
      subtitle: s.subtitle,
      defaultCategory: s.defaultCategory,
      isTvScreen: true,
      archived: false,
      season: s.season,
      storeId: STORE_ID,
      createdAt: now,
    })),
  )
  await db.insert(displaySections).values(
    tv.map(s => ({
      id: `${s.slug}-sec-1`,
      slug: s.slug,
      sortOrder: 1,
      config: { type: 'menu-category', title: s.title, category: s.defaultCategory },
    })),
  )

  // ── Floor plans + tables + QR codes ───────────────────────────────────────
  const floors = [
    { id: 'floor-main', name: 'Main Hall', level: '1', sortOrder: 1 },
    { id: 'floor-patio', name: 'Patio', level: '1', sortOrder: 2 },
  ]
  await db.insert(floorPlans).values(floors.map(f => ({ ...f, isActive: true, storeId: STORE_ID, createdAt: now })))

  const tables = [
    { id: 'table-1', floorId: 'floor-main', label: '1', seats: 2, posX: 1, posY: 1, sortOrder: 1 },
    { id: 'table-2', floorId: 'floor-main', label: '2', seats: 4, posX: 2, posY: 1, sortOrder: 2 },
    { id: 'table-3', floorId: 'floor-main', label: '3', seats: 4, posX: 3, posY: 1, sortOrder: 3 },
    { id: 'table-4', floorId: 'floor-patio', label: 'P1', seats: 6, posX: 1, posY: 2, sortOrder: 4 },
  ]
  await db.insert(diningTables).values(
    tables.map(t => ({ ...t, status: 'free', isActive: true, storeId: STORE_ID, createdAt: now })),
  )

  const qrTokens: Record<string, string> = {}
  await db.insert(qrCodes).values(
    tables.map(t => {
      const token = randomBytes(12).toString('hex')
      qrTokens[t.id] = token
      return {
        id: `qr-${t.id}`,
        tableId: t.id,
        token,
        url: `/t/${token}`,
        isActive: true,
        createdAt: now,
        rotatedAt: null,
      }
    }),
  )

  // ── Business settings ─────────────────────────────────────────────────────
  await db.insert(settings).values({
    key: 'customer_info',
    value: JSON.stringify({
      name: 'FULALA',
      companyName: 'EURO-CONSUL, s.r.o.',
      address: 'Kostečná 121/3, Staré Město, Praha 1',
      phone: '+420 123 456 789',
      email: 'hello@fulala.cz',
      hours: 'Mon–Sun 11:00–22:00',
      ico: '28167007',
      dic: '',
      vatRegistered: false,
      bankAccount: '',
      footerNote: 'Děkujeme za návštevu! / Thank you for visiting!',
      exchangeRate: 24.2,
    }),
  })

  // ── Test orders (spread across lifecycle statuses) ────────────────────────
  // Prices are whole-CZK menu prices; convert to cents for storage.
  const testOrders = [
    { id: 'ord-1', type: 'dine_in', fulfilment: 'eat_in', status: 'confirmed', tableId: 'table-1', customer: 'Tereza N.', lines: [{ id: 'l-1a', itemId: 'm-d1', name: 'Har Gow with shrimp', price: 179, qty: 2 }, { id: 'l-1b', itemId: 'm-h1', name: 'Passion Fruit (House-crafted)', price: 89, qty: 1 }], note: 'Allergy: shellfish' },
    { id: 'ord-2', type: 'dine_in', fulfilment: 'eat_in', status: 'preparing', tableId: 'table-2', customer: 'Max M.', lines: [{ id: 'l-2a', itemId: 'm-nu2', name: 'Fresh Beef Noodles in House Broth', price: 319, qty: 1 }, { id: 'l-2b', itemId: 'm-d3', name: 'Steamed Beef & Onion Dumplings', price: 209, qty: 1 }] },
    { id: 'ord-3', type: 'dine_in', fulfilment: 'eat_in', status: 'ready', tableId: 'table-3', customer: 'Anna K.', lines: [{ id: 'l-3a', itemId: 'm-nu1', name: 'Fresh Noodles with Minced Pork in Broth', price: 289, qty: 2 }] },
    { id: 'ord-4', type: 'preorder', fulfilment: 'takeaway', status: 'pending', tableId: null, customer: 'Petr S.', lines: [{ id: 'l-4a', itemId: 'm-d4', name: 'Chicken, Spinach & Corn Dumplings with Cheese', price: 199, qty: 1 }, { id: 'l-4b', itemId: 'm-a1', name: 'Coca-Cola', price: 39, qty: 2 }], note: 'Pickup at 12:30' },
    { id: 'ord-5', type: 'dine_in', fulfilment: 'eat_in', status: 'served', tableId: 'table-4', customer: 'Klára V.', lines: [{ id: 'l-5a', itemId: 'm-nu3', name: 'Spicy Chicken Noodles in House Broth', price: 279, qty: 1 }, { id: 'l-5b', itemId: 'm-a2', name: 'Wanglaoji Herbal Drink (310ml)', price: 89, qty: 1 }] },
    { id: 'ord-6', type: 'dine_in', fulfilment: 'eat_in', status: 'collected', tableId: 'table-1', customer: 'Lukáš P.', lines: [{ id: 'l-6a', itemId: 'm-nu4', name: 'Fresh Chongqing Wanza Noodles', price: 309, qty: 1 }, { id: 'l-6b', itemId: 'm-h8', name: 'Chinese Beer (Tsingtao)', price: 79, qty: 2 }] },
    { id: 'ord-7', type: 'dine_in', fulfilment: 'eat_in', status: 'served', tableId: 'table-2', customer: 'Martina K.', lines: [{ id: 'l-7a', itemId: 'm-d2', name: 'Steamed Pork & Chinese Cabbage Dumplings', price: 179, qty: 2 }, { id: 'l-7b', itemId: 'm-ct1', name: 'Black Tea (500ml)', price: 79, qty: 1 }] },
  ]

  for (const o of testOrders) {
    const subtotal = o.lines.reduce((s, l) => s + l.price * l.qty, 0) * 100
    const tax = Math.round(subtotal * 0.15)
    const total = subtotal + tax
    const created = now - Math.floor(Math.random() * 3600000)
    const tableToken = o.tableId ? qrTokens[o.tableId] ?? null : null
    const order: NewOrder = {
      id: o.id,
      orderType: o.type,
      fulfilment: o.fulfilment,
      status: o.status,
      channel: 'main',
      tableToken,
      tableSessionId: null,
      dayKey: dayKey(created),
      dailyNumber: testOrders.indexOf(o) + 1,
      customerName: o.customer,
      customerPhone: null,
      deliveryAddress: null,
      fulfilAt: null,
      subtotal,
      tax,
      total,
      note: o.note ?? null,
      createdBy: 'waiter',
      createdAt: created,
      dueAt: created + 1800000,
      storeId: STORE_ID,
    }
    await db.insert(orders).values(order)
    const lines: NewOrderLine[] = o.lines.map((l, i) => ({
      id: l.id,
      orderId: o.id,
      menuItemId: l.itemId,
      name: l.name,
      unitPrice: l.price * 100,
      quantity: l.qty,
      options: [],
      note: null,
      sortOrder: i,
      department: 'kitchen',
    }))
    await db.insert(orderLines).values(lines)
  }

  // ── Test reservations ─────────────────────────────────────────────────────
  const today = dayKey(now)
  const tomorrow = dayKey(now + 86400000)
  const res = [
    { id: 'res-1', guest: 'Familie Müller', phone: '+420 777 111 222', email: 'mueller@example.de', size: 4, date: today, slot: '12:00', status: 'confirmed', tableId: 'table-2' },
    { id: 'res-2', guest: 'Tereza Nováková', phone: '+420 777 333 444', email: 'tereza@cz.eu', size: 2, date: today, slot: '13:00', status: 'pending', tableId: null },
    { id: 'res-3', guest: 'John Smith', phone: '+420 777 555 666', email: 'john@uk.co', size: 6, date: tomorrow, slot: '19:00', status: 'confirmed', tableId: 'table-4' },
  ]
  await db.insert(reservations).values(
    res.map(r => ({
      id: r.id,
      reservationType: 'table',
      guestName: r.guest,
      phone: r.phone,
      email: r.email,
      partySize: r.size,
      date: r.date,
      timeSlot: r.slot,
      endTime: null,
      eventType: null,
      specialRequests: null,
      status: r.status,
      tableId: r.tableId,
      storeId: STORE_ID,
      createdAt: now,
      updatedAt: now,
    })),
  )

  console.log(
    `✓ Seeded: 1 store, ${SEED_CATEGORIES.length} categories, ${SEED_MENU_ITEMS.length} items, ${staff.length} users, ${gallery.length} gallery images, ${tv.length} TV screens, ${tables.length} tables, ${tables.length} QR codes, ${testOrders.length} orders, ${res.length} reservations`,
  )
}

seed()
  .then(() => closeDb())
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Seed failed:', err)
    closeDb().finally(() => process.exit(1))
  })
