import { readdir, readFile } from 'node:fs/promises'
import { beforeAll, beforeEach } from 'vitest'
import { prisma } from './prisma'

/**
 * Wer diese Datei importiert, bekommt für seine Testdatei eine eigene, bei jedem Test leere
 * Datenbank im Arbeitsspeicher (`TEST_DATABASE_URL` in `vitest.config.ts`). Ihre Tabellen entstehen
 * aus denselben Migrationen, die auch ein frischer Clone anwendet — ein zweites Schema für
 * Tests wiche sonst still vom echten ab.
 *
 * Ausdrücklich importiert statt als `setupFiles` gesetzt: sonst öffnete auch jede Testdatei
 * über reine Funktionen eine Datenbank, und eine kaputte Migration ließe sie mitfallen.
 */
const migrationsDirectory = new URL('../../prisma/migrations/', import.meta.url)

beforeAll(async () => {
  const migrations = (await readdir(migrationsDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  for (const migration of migrations) {
    const sql = await readFile(new URL(`${migration}/migration.sql`, migrationsDirectory), 'utf8')
    for (const statement of sql.split(';').filter((part) => part.trim())) {
      await prisma.$executeRawUnsafe(statement)
    }
  }
})

/**
 * Die Datenbank einer Testdatei überlebt deren Tests. Ohne diese Leerung sähe jeder Test die
 * Zeilen seiner Vorgänger — und eine Prüfung auf die vollständige Liste bräche an fremdem Inhalt.
 */
beforeEach(async () => {
  const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  )

  for (const { name } of tables) await prisma.$executeRawUnsafe(`DELETE FROM "${name}"`)
})
