import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import config from './prisma.config'

describe('Prisma-Konfiguration', () => {
  it('zeigt auf eine feste SQLite-Datei im Projekt', () => {
    expect(config.datasource?.url).toBe('file:./prisma/dev.db')
  })

  /**
   * Ohne die Bedingung `react-server` zieht der Seed über `src/db/prisma.ts` das Paket
   * `server-only` in der Fassung, die beim Laden bedingungslos wirft — und kein Weg des Seeds
   * zur Datenbank funktioniert.
   */
  it('verdrahtet den Seed-Läufer unter der Server-Bedingung', () => {
    expect(config.migrations?.seed).toBe('tsx --conditions=react-server prisma/seed.ts')
  })

  /**
   * Der von Prisma erzeugte Client schlägt in seinem Beispielcode `process.env.DATABASE_URL`
   * vor. Wer dem folgt, nimmt einem frischen Clone die Voraussetzungslosigkeit — die
   * Zusicherung oben bliebe dabei erfüllt, solange die Variable ungesetzt ist.
   */
  /**
   * `DATABASE_URL` ist der Name, den `prisma init` und jede Anleitung in die `.env` schreiben
   * — und Next lädt die `.env` von selbst. Hörte die Anwendung darauf, öffnete sie eine
   * Datenbank, die keine Migration je angefasst hat, während `prisma migrate dev` weiter die
   * richtige migriert und Vollzug meldet. Der Zugang der Tests trägt deshalb einen Namen, mit
   * dem niemand sonst rechnet.
   */
  it('hört auf keine Umgebungsvariable, die auch ein anderer setzen würde', async () => {
    for (const file of ['./prisma.config.ts', './src/db/database-url.ts', './src/db/prisma.ts']) {
      const source = await readFile(new URL(file, import.meta.url), 'utf8')

      expect(source).not.toMatch(/process\.env\.DATABASE_URL/)
    }
  })

  it('liest den Pfad aus keiner Umgebungsvariable', async () => {
    for (const file of ['./prisma.config.ts', './src/db/database-url.ts']) {
      const source = await readFile(new URL(file, import.meta.url), 'utf8')

      expect(source).not.toMatch(/process\.env/)
    }
  })
})
