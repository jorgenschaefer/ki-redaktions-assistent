---
id: 03
status: done
depends_on: [02]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Drafts umbenennen und löschen

## Satisfies
- **US-3.1** – Umbenennen im Kopfbereich
- **US-3.2** – leerer Titel stellt den vorherigen wieder her
- **US-4.1** – Löschen fragt unter Nennung des Titels nach
- **US-4.2** – Löschen entfernt Draft, Threads, Nachrichten und Vorschläge
- **C-13** – die beiden neuen Endpunkte validieren ihre Eingabe

## Preconditions
- Ticket 02 hat `Draft`, Datenzugriff, Listenseite, Kopfbereich und die Endpunktform angelegt.

## Touches
- Den Datenzugriff aus Ticket 02, der um Umbenennen und Löschen wächst.
- Den Kopfbereich aus Ticket 02, dessen Titel hier bearbeitbar wird.
- Die Listenseite aus Ticket 02, deren Kontextaktionen Wirkung bekommen.

## Provides
- Das Löschen eines Drafts, das seine Kinder mitnimmt. Ticket 11 legt Thread, Message und Suggestion so an, dass sie in diese Kaskade fallen.

## Out of scope
- Eine Wiederherstellung gelöschter Drafts. Löschen ist unwiderruflich; deshalb fragt US-4.1 unter Nennung des Titels nach.

## Verification
- **US-4.2** nennt Kinder, die es hier noch nicht gibt. Der Test wird gegen den `Draft` geschrieben und **in Ticket 11 erweitert**, sobald die Kindmodelle entstehen: Ticket 11 legt sie kaskadierend an und ergänzt den Test um je ein Kind. Ohne diese Ergänzung ist US-4.2 nur zur Hälfte belegt.

## Record
**Commit:** d6962e0

**Decisions:**
- **Löschen sitzt nur auf der Karte der Startseite, nicht im Kopfbereich des Editors** (`src/drafts/draft-list.tsx:34`). Die Gestaltungssprache der Spec führt die Kontextaktionen an der Karte und zählt den Kopfbereich vollständig auf, ohne ein Löschen darin; US-4.2 „ich stehe auf der Startseite“ liest sich dann als „ich bleibe dort“, und der Schreibweg holt sie mit `router.refresh()` frisch. Verworfen: ein zweiter Auslöser im Kopfbereich — kein Kriterium verlangt ihn, und er bräuchte einen Navigationsweg, den der Auslöser an der Karte nicht braucht.
- **Die „Umbenennen“-Kontextaktion an der Karte ist nicht gebaut.** Die Spec nennt sie in ihrer Gestaltungssprache neben „Löschen“; US-3.1 verankert das Umbenennen aber im Kopfbereich, und kein zitiertes Kriterium deckt einen zweiten Weg. Ein zweiter wäre auch ein zweiter Ort, an dem die Regel aus US-3.2 lebt. **Hier ist zu entscheiden, ob die Skizze oder das Kriterium gilt** — sonst leitet ein späterer Gestaltungsdurchgang die Skizze wieder ab. Zwei kleinere Folgen der jetzigen Form: die zerstörerischste Aktion ist die einzige mit einem Klick erreichbare auf der Seite, und der zugängliche Name der Schaltfläche wird bei langen Titeln lang (gemessen 88 Zeichen), was ein Menü-Etikett nicht täte.
- **Ein Klick auf „Löschen“ ist eine gewöhnliche Schaltfläche, kein ⋯-Menü** (`src/drafts/delete-draft-dialog.tsx:28`). Bei einer Aktion kostete ein Menü einen Tastendruck und eine Radix-Primitive für nichts. Ihr zugänglicher Name trägt den Titel, damit die vielen „Löschen“ der Liste unterscheidbar bleiben.
- **Die Eingabetaste beendet die Titeländerung ebenso wie das Verlassen des Feldes** (`src/drafts/draft-title-field.tsx:33`). Die Spec nennt nur „das Feld verlassen“; ein einzeiliges Feld, das den getippten Titel bis zum Wegklicken unbestätigt hält, bricht die Zusage, die jedes andere macht. Verworfen: Escape als Gegenstück — es bräuchte einen dritten Zustand, und die Spec verlangt nichts dergleichen.
- **Scheitert der Endpunkt, bleibt der getippte Titel stehen** (`src/drafts/use-rename-draft.ts:40`), anders als im leeren Fall. US-3.2 verlangt die Wiederherstellung nur für den leeren Titel; einen Titel wegzuwerfen, den der Redakteur wirklich geschrieben hat, verlöre seine Arbeit, und das nächste Verlassen versucht es erneut.
- **Ein Verlassen, das nichts geändert hat, ruft den Endpunkt nicht** (`src/drafts/use-rename-draft.ts:35`). Umbenennen ist eine Änderung und hebt den Draft an die Spitze der Liste — genau das darf ein Verlassen ohne Änderung nicht auslösen. Verglichen wird gegen den abgeschnittenen Titel, „ Baumpflege “ gilt also als unverändert.
- **Umbenennungen laufen nacheinander, und der Vergleich liest den gespeicherten Titel erst nach dem `await`** (`src/drafts/use-rename-draft.ts:26,78`). Gleichzeitig entschieden die Antwortzeiten, welcher Titel zuletzt in der Datenbank steht; das Feld zeigte dann einen, den der Server nie bekommen hat, und die Richtigstellung galt als unverändert. Deshalb steht „was der Server hält“ als Verweis, nicht als Zustand.
- **Kein eigenes Modul für die Geschäftslogik von Umbenennen und Löschen** (`src/drafts/draft-actions.ts:39,56`): der Endpunkt ruft den Datenzugriff unmittelbar. Keiner der beiden hat eine Regel über „prüfen, dann schreiben“ hinaus — `create-draft.ts` verdient sein Modul, weil es das leere Dokument aus dem geteilten Schema ableitet. Verworfen: ein symmetrisches Modul je Aktion; es wäre ein Durchreicher.
- **Ein unbekannter Draft scheitert laut** (`src/drafts/draft-storage.ts:39,48`): `update`/`delete` werfen, wo `updateMany`/`deleteMany` nur zählten. Ein zweites Löschen desselben Drafts wäre damit nicht mehr von einem Löschen erfundener Kennungen zu unterscheiden. Der einzige Weg eines lokalen Nutzers dorthin — Escape mitten im Löschen, dann erneut bestätigen — ist geschlossen, weil ein laufendes Löschen beim Schließen des Dialogs nicht freigegeben wird (`src/drafts/use-delete-draft.ts:27`).
- **`DeleteDraftResult` trägt keine Feldmeldungen** (`src/drafts/draft-actions.ts:50`), anders als die beiden anderen Endpunkte: Löschen hat kein Eingabefeld, das eine tragen könnte.
- **Der Hinweis am Titelfeld setzt kein `aria-invalid`** (`src/drafts/draft-title-field.tsx:27`). Er berichtet, was mit der Eingabe geschehen ist — nach der Wiederherstellung steht im Feld ein gültiger Titel, und nach einem gescheiterten Speichern ein ungespeicherter, kein ungültiger. Er hängt über `aria-describedby` am Feld und verschwindet, sobald es wieder angefasst wird.
- **`vitest.config.ts:28` bekommt `?cache=shared`.** Ohne das gehört eine Datenbank im Arbeitsspeicher der einen Verbindung, die sie geöffnet hat; Prisma öffnet für `$transaction`, `updateMany` und `deleteMany` eine weitere, und ab da meldet jede Abfrage „no such table“, obwohl die Migrationen gelaufen sind — gemessen. **Ticket 11 betrifft das unmittelbar:** C-10 verlangt einen Test über eine Transaktion mit erzwungenem Fehler, und der wäre ohne diesen Zusatz nicht schreibbar. `src/db/test-database.test.ts` hält es fest, damit der Zusatz nicht als Zierrat wegvereinfacht wird.

**Verification:**
- **US-4.2 ist zur Hälfte belegt, wie die `Verification` des Tickets es vorsieht.** `src/drafts/draft-storage.test.ts:213` heißt „nimmt beim Löschen alles mit, was am Draft hängt“ und prüft heute nur die Wurzel; **Ticket 11 ergänzt je ein Kind**. Zur Kaskade selbst nachgemessen: `PRAGMA foreign_keys` liefert unter `@prisma/adapter-libsql` `1`, ein Kind mit `ON DELETE CASCADE` verschwindet wirklich, und ein Kind mit `RESTRICT` lässt `prisma.draft.delete` werfen. Prismas Vorgabe für eine erforderliche Beziehung ist `Restrict` — Ticket 11 muss `onDelete: Cascade` also ausdrücklich schreiben.
- Der ganze Weg ist im gebauten Stand im echten Browser durchgespielt, die Naht, die kein Unit-Test erreicht: Umbenennen über die Server Action bis in die Zeile und zurück in die Liste, der leere Titel samt Wiederherstellung und Hinweis, zwei Umbenennungen dicht hintereinander (Feld, Liste und Datenbank stimmen auf denselben Titel überein), die Rückfrage vor dem Löschen, das Löschen selbst, der Empty State nach dem letzten Draft und 404 auf dem gelöschten Draft.
- **C-16** für die geänderte Karte bei 1024 px sichtgeprüft: kein waagerechtes Scrollen, überlanger Titel wird gekürzt, die Schaltfläche bleibt in der Karte. Der Hinweisstreifen am Titel liegt über dem Rand des Kopfbereichs (Unterkante 79 px), der Inhaltsbereich beginnt bei 99 px — er überdeckt Polsterung, keinen Text.

**Unresolved:**
- **Ein getippter, nie bestätigter Titel ist verloren, wenn der Browser zurückgeht oder neu lädt.** Jeder Weg *in der Seite* speichert (Wegklicken, Tabulator, Eingabetaste, auch der Klick auf „Alle Drafts“ — im Browser nachgemessen, weil `mousedown` zuerst das Feld verlässt); es fehlt nur ein Auslösen bei `beforeunload`/`visibilitychange`. Nicht gebaut: US-3.1 verspricht das Speichern beim Verlassen des Feldes, und diese Maschinerie ist C-14 und Ticket 13.
- **Der Hinweis am Titel bleibt stehen, wenn das Feld nie wieder angefasst wird.** Tippen und erneutes Anfassen räumen ihn weg; wer danach nur noch im Text arbeitet, behält ihn. Das ist dieselbe Beharrlichkeit, die `TextField` im Anlege-Dialog hat, und die letzte wahre Aussage über den Titel.
- **Zwei Browser-Tabs können sich beim Löschen widersprechen:** löscht der eine, meldet der andere „Der Draft konnte nicht gelöscht werden“ für einen Draft, der weg ist. Nicht geschlossen — die Non-Goals schließen Mehrbenutzer- und Echtzeitfunktionen aus, und ein idempotentes Löschen könnte „schon weg“ nicht von „gab es nie“ unterscheiden.
- **`src/app/drafts/[id]/page.tsx:11` führt auf Nexts englische, ungestaltete 404-Seite**, und Löschen macht daraus einen Weg mit zwei Klicks (Draft löschen, dann Zurück). Die Spec verlangt eine deutsche Oberfläche; eine eigene `not-found.tsx` ist hier nicht gebaut, weil sie eine neue Fläche ohne zitiertes Kriterium wäre und der Weg schon vor diesem Ticket über eine erfundene URL offen stand. **Zu entscheiden.**
- **`use-delete-draft.ts` ist eine nahe Zweitschrift von `use-create-draft.ts`**, und `delete-draft-dialog.tsx` eine von `new-draft-dialog.tsx`. Heute vertretbar — die eine navigiert, die andere holt frisch; die eine kennt Feldmeldungen, die andere nicht. Eine dritte Abschrift sollte die Herausnahme erzwingen.
- **Nach dem Löschen wandert der Fokus auf `<body>`**, weil Karte und offener Dialog mit der frischen Liste verschwinden; angesagt wird nichts. C-12 verlangt die Fokusführung für das Entscheiden von Vorschlägen, nicht für das Löschen einer Listenzeile.
- **Der Löschen-Endpunkt ist unauthentifiziert und ungedrosselt** und trifft eine Kennung, die jede Liste hergibt. Das ist die ausdrückliche Lage der Spec (C-13 setzt die Authentifizierungspflicht aus, die Validierungspflicht nicht), hier noch einmal festgehalten, weil dies der erste Endpunkt ist, der Daten *vernichtet*.
- Beim Überfahren einer Karte hebt sich ihr ganzer Rahmen, obwohl nur der innere Verweis navigiert; die Polsterung neben „Löschen“ ist damit eine leuchtende, aber tote Klickfläche. Nicht geändert: die Karte *ist* die Zeile, und ein Hervorheben der Zeile beim Überfahren ist gewöhnlich.
