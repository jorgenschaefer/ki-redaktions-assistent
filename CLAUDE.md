# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Sprache

Das gesamte Repository ist **deutsch**: Bezeichner der Domäne, Kommentare, Testnamen, Oberfläche,
Commit-Nachrichten, ADRs. Neuer Code hält das durch. Kommentare begründen (*warum so und nicht
anders*), sie beschreiben nicht, was der Code ohnehin sagt — siehe die vorhandenen Dateikopf-Kommentare
als Maßstab.

## Befehle

```bash
npm run check        # typecheck + lint + test — das Tor vor jedem Commit
npm run typecheck    # tsc --noEmit
npm run lint         # eslint . --max-warnings 0
npm run test         # vitest run (beide Projekte)
npm run dev          # Next-Entwicklungsserver auf :3000

npx vitest run src/pfad/datei.test.ts          # eine Testdatei
npx vitest run -t 'Teil des Testnamens'        # nach Testnamen
npx vitest run --project mechanics             # nur ohne DOM
```

Erstes Setup (siehe README): `npm install` → `npx prisma migrate dev` → `npx prisma db seed`.
Nach jeder Änderung an `prisma/schema.prisma`: `npx prisma migrate dev` — das erzeugt die Migration
**und** den Client unter `src/generated/prisma` (nicht versioniert, entsteht sonst per `postinstall`).

KI-Funktionen brauchen `OPENAI_API_KEY` in `.env.local` (optional `AI_MODEL`, Vorgabe `gpt-5`).
Ohne Schlüssel bleibt alles außer „KI fragen“ bedienbar — Tests brauchen ihn nie.

## Testaufbau

`vitest.config.ts` fährt **zwei Projekte, und die Dateiendung entscheidet**:

* `*.test.ts` → Projekt `mechanics`, `environment: 'node'`, kein DOM, kein Setup-File.
* `*.test.tsx` → Projekt `ui`, `environment: 'jsdom'`, Testing Library, `vitest.setup.ts`.

Ein Test, der ein DOM braucht, muss also `.tsx` heißen — auch wenn kein JSX darin vorkommt.
Umgekehrt gehört Mechanik bewusst nach `.ts`: die Vorschlagskommandos sind ohne Browser prüfbar,
und das soll so bleiben.

**Datenbank in Tests:** `import '@/db/test-database'` (Seiteneffekt-Import) gibt der Testdatei eine
eigene, vor jedem Test geleerte SQLite im Arbeitsspeicher, deren Tabellen aus den echten Migrationen
in `prisma/migrations/` entstehen. Ohne diesen Import steht die Datenbank leer da — Absicht: greift ein
Oberflächen-Test versehentlich durch, fällt er auf, statt Entwicklungsdaten zu ändern.

**Auch Papiere sind getestet:** `setup.test.ts` prüft die Setup-Befehle in `README.md` und `README.de.md`,
`docs/adr/0001-technologie-stack.test.ts` prüft die im ADR genannten Hauptversionen gegen die
installierten, `prisma.config.test.ts` prüft, dass keine Umgebungsvariable den Datenbankpfad kapert.
Wer Stack, README-Befehle oder Datenbankverdrahtung anfasst, fasst diese Tests mit an.

## Architektur

Next.js App Router · TypeScript · Tailwind v4 · Prisma 7 auf SQLite (libsql-Adapter) ·
Tiptap 3 / ProseMirror · Vercel AI SDK (`ai@7`) mit `@ai-sdk/openai`. Pfad-Alias `@/*` → `src/*`.
Die Entscheidungen stehen in `docs/adr/`; `docs/adr/0003` ist die wichtigste.

### Der Kern: ein Vorschlag ist ausgezeichneter Text im Dokument

Es gibt **keine** Vorschlagsposition neben dem Dokument. Ein Vorschlag besteht aus Marken im
ProseMirror-Dokument — `insertion` auf hinzuzufügendem Text, `deletion` auf zu entfernendem, beide
mit derselben `suggestionId`; dazu `threadAnchor` für Kommentar-Anker und das Knoten-Attribut
`blockTypeChange` für Blockart-Vorschläge. Übernehmen und Verwerfen sind damit reine Textoperationen
(`src/suggestions/decide-suggestion.ts`), keine Statusverwaltung. Die Prisma-Tabelle `Suggestion`
trägt nur, was das Dokument nicht tragen kann: Begründung, Status, Entscheidungsprotokoll.

Wer hier etwas ändert, liest zuerst ADR-0003 und den Abschnitt „Wie der Edit-Mechanismus funktioniert“
in `README.de.md`. Der Vorgänger-Entwurf mit Positionen als Ganzzahlen neben dem Dokument ist an genau
dieser Stelle viermal gescheitert.

Zentrale Begriffe im Code:

* **`committedText`** (`src/suggestions/committed-text.ts`) — die Projektion des Dokuments ohne offene
  Einfügungen und mit offenen Löschungen. Einzige Textquelle für KI-Kontext, Zitatauflösung und jeden
  Text-mit-Text-Vergleich. Blockgrenzen sind `\n`.
* **Veralten** (`suggestion-staleness.ts`) — reine Ableitung aus Dokument + Zeilen. Ein veralteter
  Vorschlag wird nicht repariert, sondern nur noch verwerfbar.
* **Invarianten** (`suggestion-invariants.ts`) — ein Vorschlag liegt in genau einem Block, bildet dort
  einen Bereich, und darin liegt kein zweiter. Die Mechanik-Tests rufen die Prüfung nach jeder Änderung.
* **Wächter** — `suggestion-markup-guard.ts` entfernt Auszeichnungen aus jeder Transaktion, die nicht
  mit `setMeta(suggestionCommandMeta, true)` gekennzeichnet ist; `suggestion-break-guard.ts` schützt die
  Blockgrenzen. Beide hängen über `suggestion-plugins.ts` an **einer** Liste, die Editor *und*
  browserlose Tests bekommen.

### Ein Schema für alle drei Seiten

`src/editor/extensions.ts` ist die einzige Extension-Liste; daraus leitet `editorSchema` ab. Editor
(`use-draft.ts`), Server (`reconcile.ts`, `save-draft.ts`) und Tests (`editor-state.ts` baut einen
`EditorState` ohne DOM) benutzen dasselbe Schema. Die Datei darf **keine** `'use client'`-Direktive
tragen — ein Test hält das fest.

### Kommandos, Endpunkte, Ränder

* **Kommandos** sind reine Funktionen über `EditorState` (`suggest-change.ts`, `decide-suggestion.ts`,
  `anchor-thread.ts`, `delete-thread.ts`). Sie kennen weder DOM noch Datenbank und geben Transaktion
  bzw. neuen Zustand zurück, damit der Aufrufer sie verketten kann.
* **Endpunkte** sind Server Actions (`'use server'`: `src/drafts/draft-actions.ts`,
  `src/ai/ai-actions.ts`). Sie sind zugleich Aufruf und Controller: `unknown` herein, Zod-Prüfung an der
  Grenze, ab dort nur geprüfte Domänenobjekte. Es gibt keine Anmeldung — die Prüfpflicht besteht
  trotzdem, denn die Nutzlast kommt aus dem Browser.
* **Ränder** tragen `import 'server-only'` (`src/db/prisma.ts`, `src/ai/ask-model.ts`). Zieht eine
  Client-Komponente sie mit, scheitert der Bau statt der Laufzeit. In Tests wird `server-only` über
  einen Alias in `vitest.config.ts` auf die leere Fassung gelegt.
* **Die Antwort des Modells** ist Fremdeingabe wie jede andere und geht durch `aiAnswerSchema`
  (`src/ai/ai-answer.ts`). `union` statt `discriminatedUnion` ist Absicht: OpenAIs strenger
  `response_format` verträgt kein `oneOf`.

### Datenbank

Der Pfad steht als **eine hartkodierte Zeile** in `src/db/database-url.ts`, gelesen von
`prisma.config.ts` (Migrationen) und `src/db/prisma.ts` (Anwendung). `DATABASE_URL` wird bewusst
**nicht** gelesen — Next lädt `.env` von selbst, und die Anwendung öffnete sonst eine nie migrierte
Datei. `TEST_DATABASE_URL` gilt nur für die Anwendung und ist ausschließlich der Testzugang.

### Schnitt der Verzeichnisse

`src/` ist nach Domäne geschnitten, nicht nach Technik: `drafts`, `editor`, `suggestions`, `threads`,
`ai`, `db`, `demo`, `ui` (generische Bausteine), `app` (Routen). Tests liegen neben ihrer Datei.
`src/generated/` ist erzeugt und von Lint wie Tests ausgenommen.

### Speichern

`save-draft-schedule.ts` entscheidet allein den Zeitpunkt (entprellt 1 s, Decke 5 s, ansteigende
Wiederholversuche) und kennt weder React noch Datenbank — deshalb ohne DOM prüfbar. Geschrieben wird
der Stand im Ganzen: Dokument samt Threads; was nicht mehr dabei ist, gilt als gelöscht. Beim Laden
gleicht `reconcile.ts` auf dem Server Dokument und Zeilen ab.
