---
effort: L
value: S
---

# Auf Prisma 8 umsteigen

Installiert ist Prisma 7.10.1, aktuell ist 8.0.1 (Stand 2026-12-28). Das Update wurde nicht
versucht, denn es ist mehr als eine neue Versionsnummer:

- `@prisma/client` und `@prisma/adapter-libsql` gibt es nicht in Version 8. An ihre Stelle treten
  neue Pakete, für SQLite `@prisma/orm-sqlite`, `@prisma/orm-target-sqlite`,
  `@prisma/orm-framework`, `@prisma/orm-family-sql` und `@prisma/orm-toolchain`.
- Die Unterstützung für SQLite ist noch „Early Access“: jede neue Version darf sie ändern.
  Allgemein freigegeben ist nur PostgreSQL.
- Prisma 7 bekommt nach dem Erscheinen von Version 8 noch 18 Monate lang Korrekturen.

Für Anwendungen auf Prisma 7 gibt es eine eigene Anleitung:
<https://www.prisma.io/docs/guides/upgrade-prisma-orm>. Die Versionshinweise stehen unter
<https://github.com/prisma/orm/releases/tag/v8.0.1>.

Betroffen sind `prisma/schema.prisma`, `prisma.config.ts`, die drei Migrationen in
`prisma/migrations/`, `src/db/prisma.ts`, `src/db/test-database.ts` (baut die Tabellen der Tests aus
den Migrationen) und `src/drafts/draft-storage.ts`. Die Setup-Befehle in beiden READMEs prüft
`setup.test.ts`.
