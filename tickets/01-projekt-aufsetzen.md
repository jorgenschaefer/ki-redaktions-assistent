---
id: 01
status: todo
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
