/**
 * Apply migrations. Run with: pnpm db:migrate
 * Uses drizzle-orm's postgres-js migrator against the generated ./drizzle SQL.
 */

import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { getDb, closeDb } from './client.js'

async function main() {
  const { db } = getDb()
  console.log('Running migrations...')
  await migrate(db, { migrationsFolder: './drizzle' })
  console.log('✓ migrations applied')
  await closeDb()
}

main().catch(err => {
  console.error('Migration failed:', err)
  process.exit(1)
})
