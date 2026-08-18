import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import config from './prisma.config'

describe('Prisma-Konfiguration', () => {
  it('zeigt auf eine feste SQLite-Datei im Projekt', () => {
    expect(config.datasource?.url).toBe('file:./prisma/dev.db')
  })

  it('verdrahtet den Seed-Läufer', () => {
    expect(config.migrations?.seed).toBe('tsx prisma/seed.ts')
  })

  /**
   * Der von Prisma erzeugte Client schlägt in seinem Beispielcode `process.env.DATABASE_URL`
   * vor. Wer dem folgt, nimmt einem frischen Clone die Voraussetzungslosigkeit — die
   * Zusicherung oben bliebe dabei erfüllt, solange die Variable ungesetzt ist.
   */
  it('liest den Pfad aus keiner Umgebungsvariable', async () => {
    for (const file of ['./prisma.config.ts', './src/db/database-url.ts']) {
      const source = await readFile(new URL(file, import.meta.url), 'utf8')

      expect(source).not.toMatch(/process\.env/)
    }
  })
})
