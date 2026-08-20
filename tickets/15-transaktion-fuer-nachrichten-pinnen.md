---
id: 15
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Der Rollback von Nachrichten- und Thread-Zeilen ist ungepinnt

## Satisfies

Befund aus `/trace`, mechanisch bestätigt.

> **C-7** Ein Speichervorgang shall Dokument, Threads, Nachrichten und Vorschlagszeilen in
> **einer** Datenbanktransaktion schreiben. _Verifiziert durch Test mit erzwungenem Fehler in
> der Mitte: nichts ist geschrieben._

Zwei der vier aufgezählten Dinge sind nicht nachgewiesen. Es gibt zwei Tests mit erzwungenem
Fehler — `src/drafts/draft-storage.test.ts:519` und `:380` —, und sie belegen den Rollback für
die **Dokumentspalte** und für **Vorschlagszeilen**. Für **Nachrichten** und für das **Anlegen
und Löschen von Thread-Zeilen** belegen sie nichts: beide Tests bauen auf
`createExistingDraftWith(thread)`, sodass Thread `t1` und Nachricht `m1` schon dastehen und
ihr `upsert` mit `update: {}` ein Nichts schreibt. Keine neue Nachricht und keine gültige neue
Thread-Zeile wird je geschrieben, bevor der Fehler kommt.

**Der Beweis, dass die Lücke echt ist:** `/trace` hat `message.upsert` aus der Transaktion
herausgezogen und die Schreibvorgänge hinter `$transaction` gehängt — ein Stand, in dem ein
Fehler in der Mitte verwaiste Nachrichtenzeilen zurückließe. **Alle 584 Tests blieben grün.**

Das Verhalten ist heute richtig: `src/drafts/draft-storage.ts:73-145` schreibt alles in einer
`prisma.$transaction`. Es ist nur nicht festgehalten.

## Preconditions
- Ticket 07 stellt den Speichervorgang mit Threads und Nachrichten in einer Transaktion
  bereit, Ticket 08 die Vorschlagszeilen darin.
- Die beiden bestehenden Fehlschlagtests stehen als Vorlage: der Fehler wird über eine
  unbrauchbare `createdAt` erzwungen.

## Touches
- `src/drafts/draft-storage.test.ts` — die vorhandenen Fehlschlagtests wachsen, oder es kommt
  einer daneben. Der Produktionscode ändert sich **nicht**.

## Out of scope
- Jede Änderung an `saveDraftRecord`. Es tut bereits das Richtige; hier entsteht nur der
  Nachweis. Fällt beim Schreiben des Tests etwas Falsches auf, ist das ein eigener Befund und
  kein Anlass, hier umzubauen.
- Der Rollback der Dokumentspalte und der Vorschlagszeilen. Beide sind gepinnt.
- Ein Test, der Prisma durch eine Attrappe ersetzt. Der Nachweis ist nur etwas wert, wenn er
  gegen die echte Datenbank läuft — die Testdatenbank aus Ticket 01 tut das.

## Verification
- **RED zuerst, und hier heißt das: das Verhalten absichtlich brechen.** Der Test wird gegen
  Code geschrieben, der schon funktioniert; ein grün geborener Test beweist nichts. Also
  zuerst die Nachrichtenschleife aus der Transaktion ziehen, den neuen Test scheitern sehen,
  dann zurückbauen und ihn grün sehen.
- Die Nutzlast muss eine **neue** Nachricht mit unvergebener Kennung tragen, die vor dem
  erzwungenen Fehler geschrieben würde — sonst ist der `upsert` wieder ein Nichts und der Test
  wäre so blind wie die bestehenden.
- Dasselbe für die Thread-Zeile: eine gültige neue Thread-Zeile **vor** der fehlerhaften, und
  danach die Zählung, dass sie nicht dasteht.
- Geprüft wird nach dem Fehlschlag mit einer Zählung über die Tabelle, nicht über den
  zurückgelesenen Draft: eine verwaiste Zeile hinge nicht mehr an ihm und fiele beim Lesen
  über den Draft nicht auf.

## Record

Commit `3102b41`. `npm run check` grün: 594 Tests, Typecheck und Lint sauber. Der
Produktionscode ist unverändert — der Diff besteht allein aus
`src/drafts/draft-storage.test.ts`.

### Entscheidungen

- `src/drafts/draft-storage.test.ts:566` — der erzwungene Fehler steckt in einer
  **Nachricht** des letzten Threads, nicht wie im bestehenden Test in der `createdAt` einer
  Thread-Zeile. Mit einem Fehler in der Thread-Zeile bestand der Test auch dann, wenn man die
  Nachrichtenschleife hinter die Transaktion zog: der Wurf kam davor, die verlagerten
  Schreibvorgänge liefen nie, und es entstand keine verwaiste Zeile. Verworfen, weil er genau
  den Bruch nicht gesehen hätte, gegen den er geschrieben ist.
- `src/drafts/draft-storage.test.ts:583` — ein **zweiter** Test für die weggelassene
  Thread-Zeile statt einer weiteren Zählung im ersten. Das Ticket zählt in `Satisfies` das
  „Anlegen **und Löschen** von Thread-Zeilen" auf, seine `Verification` nennt aber nur das
  Anlegen; ohne den zweiten Test blieb `thread.deleteMany` ungepinnt — mechanisch bestätigt:
  außerhalb der Transaktion ausgeführt blieben alle 594 Tests grün. Getrennt gehalten, weil
  ein Fehlschlag dann eindeutig sagt, welche Richtung gebrochen ist.
- `src/drafts/draft-storage.test.ts:73` — `reply` und `withUnwritableMessage` stehen als
  Vorlagen neben `thread` statt in den Tests. Die Antwort der KI stand vorher wörtlich in
  einem Test und wäre nun in dreien gestanden.
- **Abweichung vom Ticket, RED-Nachweis:** Das Ticket schlägt vor, für RED „die
  Nachrichtenschleife aus der Transaktion zu ziehen". Zwei nähere Varianten gingen nicht:
  vor der Transaktion geschrieben scheitern die Nachrichten am Fremdschlüssel, weil ihre
  Thread-Zeile noch fehlt; über den autocommittenden Client geschrieben blockiert SQLite und
  der Test läuft in den Timeout. Beides ist kein RED, sondern ein Testlauf, der nichts zeigt.
  Nachgewiesen wurde deshalb mit dem Bruch, den `/trace` beschreibt — die Nachrichten hinter
  der Transaktion —, und für die zweite Richtung mit `thread.deleteMany` außerhalb der
  Transaktion. Beide Zählungen sind einzeln rot gesehen worden, und unter beiden Brüchen
  bleiben alle übrigen Tests der Datei grün.

### Unresolved

- **Ohne Quality-Review geliefert.** Ausdrückliche Entscheidung gegen die Frist: der
  Code-Review lief einmal, eine zweite Runde über die Nachbesserungen entfiel. Beide
  Blocker/Should-fix-Befunde der einen Runde sind eingearbeitet und jeweils RED-first
  nachgewiesen, aber kein Reviewer hat den Stand gesehen, der jetzt eingecheckt ist.

