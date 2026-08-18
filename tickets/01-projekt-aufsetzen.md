---
id: 01
status: done
depends_on: []
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Das Projekt aufsetzen und die Gestaltungssprache festlegen

## Satisfies
- **C-8** – ein Schema aus einer geteilten Extension-Liste ohne `'use client'`
- **C-15** – Clean-Clone-Setup ohne Docker und ohne Umgebungsvariablen

## Preconditions
- Keine. Das Repository ist leer.

## Touches
- Nichts Bestehendes. Legt an: Next.js 15 App Router, TypeScript, Tailwind v4, Radix-Primitiven für Dialog/Dropdown/Tooltip/Toast, Prisma mit SQLite, Tiptap 3 auf ProseMirror, Vitest (Node-Umgebung für Mechanik, jsdom für Oberfläche), React Testing Library.

## Provides
- Ein lauffähiges Gerüst mit den in ADR-0001 und ADR-0002 festgelegten Abhängigkeiten und einem grünen Testlauf.
- Die Gestaltungssprache aus dem Design-Abschnitt der Spec als Tailwind-Tokens — Papierton, Newsreader für den Fließtext, Instrument Sans für die Bedienung, Korrekturfarben, Radien, Schatten — und die gemeinsam genutzten Bedienelemente: Schaltfläche, Dialog, Eingabefeld, Empty State, Hinweisstreifen.
- **Die geteilte Extension-Liste** in einem Modul **ohne** `'use client'`, aus der Editor, Server und Tests über `getSchema` dasselbe Schema ableiten. Enthalten sind genau: Absatz, Überschrift 2 und 3, Aufzählung, Fett, Kursiv, Undo-Historie, Platzhalter — kein StarterKit im Ganzen, damit nichts Unbeabsichtigtes wie Zeilenumbruch, Zitat oder Codeblock ins Schema gerät und die Klartextprojektion mehrdeutig macht. Ticket 04 hängt die vier Auszeichnungen daran.
- Die Seedschicht als **Mechanik ohne Inhalt**: die `prisma.seed`-Verdrahtung und ein TypeScript-Läufer, der aus dem Node-Prozess das geteilte Schema importieren kann. Ticket 22 füllt ihn.

## Out of scope
- Jedes Datenmodell, jede Seite, jede Route. Tickets 02 und 03.
- Die vier Auszeichnungen. Ticket 04.
- Die **Inhalte** der Demo-Daten. Nur der Läufer entsteht hier.

## Verification
- Kein eigenständig sichtbares Verhalten; das ist der ehrliche Preis eines Greenfield-Fundaments. Die Alternative wäre gewesen, es an eine Fachaufgabe zu heften, die dadurch zu groß würde.
- **C-15**: dokumentierter Durchlauf auf einem frischen Clone — `npm install`, `npx prisma migrate dev`, `npm run dev`. `schema.prisma` hardkodiert `file:./dev.db` und liest keine Umgebungsvariable.
- **C-8**: `getSchema` der geteilten Liste liefert in einem Test **ohne DOM** ein gültiges Schema — der erste Beleg, dass die Liste serverfähig ist.

## Record
**Commit:** 62d4144

**Decisions:**
- Prisma 7 kennt kein `url` mehr in `schema.prisma` (`prisma validate` bricht mit P1012 ab). Der hartkodierte Pfad steht deshalb in `prisma.config.ts:7`, und die Seed-Verdrahtung in `migrations.seed` statt in `package.json#prisma.seed`, das Prisma 7 entfernt hat. C-15 ist in der Sache erfüllt — kein `process.env`, feste Datei, drei Befehle auf einem frischen Clone —, aber der Wortlaut der Verification stimmt nicht mehr. Verworfen: Prisma 6.19 zu pinnen, um den Wortlaut zu treffen; das hieße, wegen einer Beschreibung eines verschwundenen Mechanismus eine Hauptversion zurückzugehen. Festgehalten durch `prisma.config.test.ts`.
- TypeScript ist auf 5.9 gepinnt, `eslint-config-next` auf 15, obwohl 6.0 bzw. 16.3 stabil sind: unter TS 6 scheitert `tsc` an Next 15s Seiteneffekt-Import von `globals.css`, und `eslint-config-next` 16 liefert Flat Config, die `FlatCompat` mit einem Zirkelbezug quittiert. ADR-0001 legt Next 15 fest, also entscheidet Verträglichkeit — `package.json:44,46`.
- `jsdom` bleibt auf 29, obwohl 30 stabil ist: 30 verlangt Node ^22.22 || ^24.15 und meldet auf dem zugesagten Boden (Node 20.19, `README.md:9`) `EBADENGINE`. Zuerst auf 30 gehoben, nach dem Nachweis wieder zurückgenommen — `package.json:48`.
- `overrides` für `postcss`, `sharp` und `deepmerge-ts` räumen fünf hohe Befunde aus `npm audit` ab, die alle über Next 15 und die Prisma-CLI hereinkommen; `npm audit fix` schlägt stattdessen Next 16 vor, was ADR-0001 widerspricht. Nachgeprüft, dass Prisma (`validate`, `migrate dev`, `db seed`, `generate`) und `next build` damit laufen — `package.json:58`.
- Die Bedienelemente nehmen **kein** `className` von außen entgegen (`src/ui/button.tsx:15`, `text-field.tsx:9`). Zwischenzeitlich mit `tailwind-merge` gelöst und wieder verworfen: es hält eigene Schriftgrößen-Token für Farb-Token und löschte `text-stale` und `text-control` still aus den erzeugten Klassenlisten. Eine vollständige Registrierung wäre eine zweite Liste aller Token, die lautlos von `globals.css` abweichen kann.
- Die Überschrift ist auf Stufe 2 und 3 beschränkt, mit `level.default = levels[0]` und `rendered: false` (`src/editor/extensions.ts:26`). Ohne die Beschränkung stünde in frisch erzeugten Überschriften Stufe 1, die das Schema nicht kennt; ohne `rendered: false` — das `addAttributes` ersetzt statt ergänzt — trüge jede Überschrift ein erfundenes `level`-Attribut im Markup.
- Der Platzhaltertext ist deutsch und steht in der geteilten Liste, nicht in der Editor-Komponente (`src/editor/extensions.ts:41`), damit es bei **einer** Liste bleibt. Die zugehörige `::before`-Regel liegt in `globals.css:74`; ohne sie setzt Tiptap nur ein Datenattribut und der Text bliebe unsichtbar.
- Testbeschreibungen sind deutsch, alle Bezeichner englisch — auch die Vitest-Projektnamen `mechanics` und `ui`. Die Sprachregel der Spec nennt Dokumentation deutsch und Bezeichner englisch; Testnamen sind hier als Dokumentation des Verhaltens eingeordnet, das gegen deutsche Kriterien nachweist.
- `src/app/page.tsx` bleibt als Platzhalterseite bestehen, obwohl „jede Seite" außerhalb des Zuschnitts liegt. Sie wurde auf einen Prüfbefund hin entfernt und wieder aufgenommen: ohne irgendeine Seite im App Router rendert Next das Wurzel-Layout nie, `globals.css` wird nie importiert und der Build erzeugt **kein** Stylesheet — die Gestaltungssprache wäre nicht überprüfbar. Die Seite trägt keine Fachaussage; Ticket 02 ersetzt sie durch die Startseite.

**Unresolved:**
- `@prisma/adapter-better-sqlite3` ist wieder ausgebaut. Ein Prüfbefund verlangte es zurück, weil Prisma 7 zum Instanziieren des Clients einen Treiber-Adapter braucht — richtig, aber es instanziiert ihn hier niemand, und das Paket zieht das native `better-sqlite3` in `npm install`, das ohne passendes Prebuild einen node-gyp-Übersetzungslauf auslöst: ein Risiko genau für C-15. Ticket 02 nimmt es mit seinem ersten Aufrufer wieder auf und löst dabei zugleich, dass der Adapter den Datenbankpfad ein zweites Mal braucht.
- Der Prüfbefund, das `deepmerge-ts`-Override sei überflüssig, ließ sich nicht bestätigen: ohne es meldet `npm audit` drei hohe Befunde über `@prisma/config`. Nachgemessen, nicht übernommen.
- Der Platzhaltertest hält den deutschen Wortlaut fest, nicht seine Darstellung; die `::before`-Regel ist bis zum Editor in Ticket 12 durch keinen Test gedeckt. Ebenso ist der Seed-Läufer nur über seinen Aufruf geprüft (`npx prisma db seed`), nicht durch einen Test — er ist ein Skript am IO-Rand.
- Das Papierkorn liegt auf `z-index: 99` und damit über dem Dialog auf `z-50`. Beabsichtigt, aber nur rechnerisch geprüft, nicht im Bild.
