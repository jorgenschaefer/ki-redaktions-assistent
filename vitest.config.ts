import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * `server-only` wirft beim Import, wenn es nicht unter der `react-server`-Bedingung
 * aufgelöst wird — die kennt nur Next. Die leere Fassung des Pakets ist genau dafür da.
 */
const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
  'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
}
const ignored = ['**/node_modules/**', '**/dist/**', '.next/**', 'src/generated/**']

/**
 * Kein Test fasst die Entwicklungsdatenbank an; wer eine braucht, importiert
 * `@/db/test-database` und bekommt eine eigene im Speicher. Auch die Oberflächen-Tests, die
 * den Datenzugriff sonst ausspähen: greift einer versehentlich doch durch, meldet die leere
 * Datenbank das laut, statt echte Daten zu ändern.
 *
 * `cache=shared` ist nicht schmückend: ohne es gehört eine Datenbank im Arbeitsspeicher der
 * einen Verbindung, die sie geöffnet hat. Prisma öffnet für `$transaction`, `updateMany` und
 * `deleteMany` eine weitere — und ab da meldet jede Abfrage „no such table“, obwohl die
 * Migrationen gelaufen sind. Mit `cache=shared` sehen alle Verbindungen desselben Prozesses
 * dieselbe Datenbank; die Trennung zwischen Testdateien macht Vitest, nicht die URL.
 * Festgehalten von `src/db/test-database.test.ts`, das ohne diesen Zusatz fällt.
 */
const testDatabaseEnv = { TEST_DATABASE_URL: 'file::memory:?cache=shared' }

export default defineConfig({
  test: {
    projects: [
      {
        // Mechanik: Vorschlagskommandos, Schema und Skripte laufen ohne DOM.
        resolve: { alias },
        test: {
          name: 'mechanics',
          environment: 'node',
          env: testDatabaseEnv,
          include: ['**/*.{test,spec}.?(c|m)[jt]s'],
          exclude: ignored,
        },
      },
      {
        // Oberfläche: React-Komponenten gegen ein jsdom-Dokument.
        plugins: [react()],
        resolve: { alias },
        test: {
          name: 'ui',
          environment: 'jsdom',
          env: testDatabaseEnv,
          include: ['**/*.{test,spec}.?(c|m)[jt]sx'],
          exclude: ignored,
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
})
