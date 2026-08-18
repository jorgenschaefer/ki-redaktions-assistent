import { defineConfig } from 'prisma/config'

/**
 * Hardkodierte SQLite-Datei statt einer Umgebungsvariable: wer das Repository klont,
 * soll ohne Docker und ohne vorbereitete Umgebung migrieren und starten können.
 */
const databaseUrl = 'file:./prisma/dev.db'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: databaseUrl },
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
})
