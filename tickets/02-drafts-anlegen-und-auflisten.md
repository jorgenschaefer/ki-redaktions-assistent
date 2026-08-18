---
id: 02
status: done
depends_on: [01]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Drafts anlegen und auflisten

## Satisfies
- **US-1.1** – Liste mit Titel, Zielformat, relativer Zeitangabe, nach letzter Änderung sortiert
- **US-1.2** – Empty State ohne Drafts
- **US-2.1** – Anlegen mit Titel und Zielformat, danach steht die Editor-Seite
- **US-2.2** – leerer Titel wird am Feld abgewiesen
- **US-2.3** – Zielformat ist danach unveränderlich
- **C-13** – die neuen Endpunkte validieren ihre Eingabe
- **C-16** – die Listenseite funktioniert ab 1024 px

## Preconditions
- Ticket 01 hat Gerüst, Tokens, Bedienelemente und die geteilte Extension-Liste angelegt.

## Touches
- Das Prisma-Schema aus Ticket 01, das sein erstes Modell bekommt.

## Provides
- Das `Draft`-Aggregat mit Titel, Zielformat und Dokumentfeld, samt Datenzugriff zum Anlegen und Lesen. Ein neuer Draft bekommt sein leeres Dokument **aus dem geteilten Schema erzeugt**, nicht als handgeschriebenes Literal.
- **Die Endpunktform** — Next.js Server Actions als Controller, mit Zod-Validierung an der Grenze —, die jedes weitere Ticket für seine eigenen Endpunkte übernimmt.
- Den Kopfbereich der Editor-Seite mit Zielformat-Badge und Titelfeld. Ticket 03 macht ihn bearbeitbar, Ticket 12 hängt den Zeichenzähler an, Ticket 13 den Speicherstatus.
- Die Editor-Route je Draft, die den Draft serverseitig lädt und eine leere Textfläche zeigt — die Fläche für Ticket 12 und den Ladeweg für Ticket 11.

## Out of scope
- Umbenennen und Löschen. Ticket 03.
- Der Editor. Ticket 12.
- Threads, Nachrichten und Vorschläge im Datenmodell. Ticket 11.
- Zielformat nachträglich ändern — zurückgestellt; das Feld hat keine Bedienfläche.
- Ein Dokument-Thread beim Anlegen. ADR-0004 sieht ihn vor, die Non-Goals schließen ihn aus: er ist die KI-Oberfläche und gehört zu Spec 002.

## Verification
- **US-1.3** — dass die geöffnete Seite Dokument, Threads **und Vorschläge** zeigt — ist bewusst in Ticket 17 beansprucht. Vor der Seitenleiste gibt es nichts, wogegen sich das prüfen ließe.

## Record
**Commit:** 413731e

**Decisions:**
- Treiber-Adapter ist `@prisma/adapter-libsql`, nicht das von Ticket 01 vorgemerkte `@prisma/adapter-better-sqlite3` (`package.json:20`). better-sqlite3 hat ein Install-Skript (`prebuild-install || node-gyp rebuild`) und liefert im Tarball keine Binärdatei mit — nachgeprüft mit `npm pack`; ein frischer Clone lädt also außerhalb der Registry nach oder übersetzt mit node-gyp, genau das Risiko für C-15, das Ticket 01 offen notiert hatte. `libsql` hat kein Install-Skript und bringt seine Plattform-Binärdateien als optionale Abhängigkeiten mit. Verworfen: dem Namen aus der Notiz zu folgen — sie nannte den Adapter, nicht das Paket, und benannte das Risiko selbst.
- Die Testdatenbank liegt im Arbeitsspeicher, eine je Testdatei, und ihre Tabellen entstehen aus denselben Migrationen wie die eines frischen Clones (`src/db/test-database.ts:12`). Verworfen: ein zweites, von Hand gepflegtes Testschema — es wiche still vom echten ab; und eine Datei auf der Platte — Aufräumen und gegenseitige Sperren zwischen parallelen Testdateien. `src/db/prisma.ts:19` liest den Pfad dafür aus `DATABASE_URL` **mit** fester Vorgabe; ohne gesetzte Variable bleibt der voraussetzungslose Start unberührt. Die Datei wird ausdrücklich importiert statt als `setupFiles` gesetzt, damit nicht jede Testdatei über reine Funktionen eine Datenbank öffnet.
- Der Pfad zur Datenbank steht als eine Zeile in `src/db/database-url.ts`, aus der Migrationen und Anwendung lesen. Vorher stand er zweimal; `DATABASE_URL` bewegt nur die Anwendung, nicht die Migrationen — das steht als Warnung am Code und in der README.
- `createDraftAction` gibt bei Erfolg die Kennung zurück, statt selbst `redirect()` aufzurufen (`src/drafts/draft-actions.ts:17`); der Schreibweg im Browser navigiert. Verworfen: `redirect()` im Endpunkt — es spart eine Runde, aber der Endpunkt muss für US-2.2 ohnehin einen Fehlerwert liefern, und einer mit zwei Rückgabewegen (Wert **oder** geworfene Navigation) ist schwerer zu prüfen als einer mit einem.
- Fehler des Endpunkts kommen als `fieldErrors` je Feldname zurück (`src/drafts/draft-actions.ts:13`), nicht als eine Meldung: US-2.2 verlangt die Meldung **am Feld**. Das ist die Form, die Ticket 03 für Umbenennen übernimmt.
- Beide Seiten sind `force-dynamic` (`src/app/page.tsx:7`, `src/app/drafts/[id]/page.tsx:6`) **und** der Endpunkt entwertet die Startseite (`src/drafts/draft-actions.ts:25`). Die beiden lösen verschiedene Fälle: das eine verhindert das Vorrendern beim Bauen, das andere den festgehaltenen Router-Eintrag im Browser. Zuerst nur `force-dynamic` gesetzt; der Zurück-Schritt aus dem frischen Editor zeigte dann eine Liste ohne ihn — im Browser nachgemessen.
- Zielformat im Dialog auf „LinkedIn-Post“ vorbelegt, den ersten Eintrag von `targetFormats` (`src/drafts/draft.ts:9`). Die Spec ist still dazu; ohne Vorbelegung wäre der häufigere Fall ein Klick teurer.
- Das Titelfeld im Kopfbereich ist `readOnly`, bis Ticket 03 das Umbenennen bringt (`src/drafts/draft-header.tsx:23`). Verworfen: den Titel bis dahin als Überschrift zu zeigen — der Kopfbereich stünde dann zweimal zur Entscheidung; und ein schreibbares Feld ohne Speicherweg verwürfe Eingaben stillschweigend. Ein Test hält den Zwischenstand fest und fällt, sobald das Feld schreibbar wird.
- **Ein Titel darf höchstens 200 Zeichen haben** (`src/drafts/draft.ts:22`). Die Spec nennt keine Grenze; ohne sie nahm der Endpunkt eine zwei Megabyte lange Zeichenkette an. Das Feld begrenzt die Eingabe zusätzlich, damit die Meldung im Regelbetrieb gar nicht erst nötig wird. Die Grenze gilt ab Ticket 03 auch fürs Umbenennen, weil beide dasselbe Schema benutzen.
- Die Zeitangabe benutzt `Intl.RelativeTimeFormat` mit `numeric: 'auto'` (`src/ui/relative-time.ts:8`), also „gestern“ und „letztes Jahr“ statt „vor 1 Tag“. Verworfen: `numeric: 'always'`, das die Beispielform der Spec überall erzwänge, im Deutschen aber unnatürlich klingt. Unter einer Minute — und bei auseinanderlaufenden Uhren — steht „gerade eben“.
- Der Datenzugriff benennt die Spalten, die er schreibt, statt das Domänenobjekt hineinzustreuen (`src/drafts/draft-storage.ts:21`), und ordnet bei gleicher Änderungszeit nach Kennung (`:33`). Das erste ist die zweite Verteidigungslinie hinter der Zod-Prüfung — die Form, die Ticket 03 und 11 kopieren; das zweite nimmt der Reihenfolge gleich alter Drafts den Zufall, den der Seed aus Ticket 22 sonst zu spüren bekäme.
- Die Grobprüfung des Dokuments beim Lesen bleibt grob (`src/editor/document.ts:13`): sie fängt eine abgeschnittene oder nicht dokumentförmige Spalte ab, prüft aber nicht gegen das Editor-Schema. Verworfen: `nodeFromJSON` im Datenzugriff — es koppelte die Speicherschicht an die Extension-Liste und liefe bei jedem Lesen; der Abgleich zwischen gespeichertem Stand und Schema ist ausdrücklich Aufgabe von `reconcile` (C-9, Ticket 11).
- Der Schreibweg liegt in `src/drafts/use-create-draft.ts`, nicht im Dialog: sein Zustandsverlauf — prüfend, laufend, gescheitert — ist damit für sich prüfbar. Das brachte den Fall ans Licht, dass ein während der Navigation geschlossener Dialog beim erneuten Öffnen kein zweites Anlegen mehr zuließ.
- Zwei Direktiven sind durch Quelltext-Tests festgehalten (`src/db/prisma.test.ts:10`, `src/drafts/draft-actions.test.ts:97`): `'use server'` und `import 'server-only'` sind Zeichenketten, die kein Typ prüft, und ihr Wegfall meldet sich erst in `next build` — der nicht Teil von `npm run check` ist.
- Hintergrund-Naht in `src/app/layout.tsx:26` behoben: unterhalb kurzer Seiten endete der Papierton am Ende des Bodys und darunter stand Weiß. Außerhalb des Zuschnitts, aber ein sichtbarer Bruch bei 1024 px auf genau der Seite, die dieses Ticket baut.

**Verification:**
- **C-16** ist mit `google-chrome --headless --window-size=1024,768` auf dem gebauten Stand sichtgeprüft: Startseite leer, Startseite mit Liste, Dialog, Editor-Seite — und einmal mit einem 88 Zeichen langen Komposital-Titel, der abgeschnitten wird, statt die Spalte zu sprengen. Kein waagerechtes Scrollen.
- Der Weg vom Klick bis zur Zeile ist im echten Browser gegen den gebauten Stand durchgespielt (Server Action, Prisma über libsql, Navigation, Zurück-Schritt) — die Naht zum Rahmenwerk, die kein Unit-Test erreicht.

**Unresolved:**
- **Das leere Dokument im Aufrufer ist über eine Attrappe festgehalten** (`src/drafts/create-draft.test.ts:10`), nicht über sein Ergebnis: ein geschriebenes Literal sähe heute genauso aus wie das erzeugte und fiele erst auf, wenn sich die Extension-Liste ändert. Der Test fällt, sobald jemand `createEmptyDocument` umgeht — mehr kann er nicht.
- Ein Titel aus unsichtbaren Zeichen ohne Leerraum-Eigenschaft (`U+200B`) gilt als nicht leer und ergibt eine leer wirkende Zeile. Ein Prüfbefund verlangte das zu schließen; nicht übernommen: US-2.2 nennt „leer oder nur Leerraum“, und `U+200B` ist beides nicht. Eine eigene Zeichenklasse dafür wäre eine Regel, die die Spec nicht aufstellt.
- Der Testaufbau zerlegt die Migrations-SQL an `;` (`src/db/test-database.ts:20`). Zwei Prüfrunden haben das angesprochen; nicht geändert, weil jedes von Prisma für SQLite erzeugte Migrationsmuster richtig zerfällt und ein falsches Bruchstück in `beforeAll` laut scheitert, statt ein halbes Schema zu hinterlassen.
- `src/db/prisma.ts:29` legt den Client für den Entwicklungsserver global ab, damit dessen Neuladen nicht bei jeder Änderung eine weitere Verbindung öffnet. Durch keinen Test gedeckt — es ist Verhalten des Entwicklungsservers, nicht der Anwendung.
- Der Endpunkt ist unauthentifiziert und ungedrosselt. Das ist die ausdrückliche Lage der Spec (C-13 setzt die Authentifizierungspflicht aus, die Validierungspflicht nicht), hier nur festgehalten, weil die Coding-Conventions sie sonst verlangen.
