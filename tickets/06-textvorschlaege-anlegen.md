---
id: 06
status: todo
depends_on: [05]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Textvorschläge anlegen

## Satisfies
- **US-8.1** – Einfügen erzeugt `insertion`; `committedText` enthält den Text nicht
- **US-8.2** – Löschen erzeugt `deletion`; `committedText` enthält den Text weiterhin
- **US-8.3** – Überschreiben erzeugt `deletion` plus anschließende `insertion` unter einer Kennung
- **US-8.7** – ein Löschbereich mit eigenem `insertion`-Text entfernt diesen wirklich; keine Doppelmarkierung
- **US-8.8** – ohne Marken verschwindet der Vorschlag, sonst folgt die Art der Ableitung

## Preconditions
- Ticket 04 hat Auszeichnungen, Invarianten-Plugin, headless `EditorState` und die C-5-Prüffunktion bereitgestellt.
- Ticket 05 hat `committedText` und die Bereichsvariante bereitgestellt.

## Touches
- Das Vorschlags-Modul aus Ticket 04, das hier seine Kommandoschicht bekommt.

## Provides
- Die benannten Kommandos, einen Textbereich einzufügen, zu löschen oder zu ersetzen, jeweils `(state, …)` → Transaktion oder Ablehnung mit Begründung, wie die Spec sie unter *Implementation decisions* festlegt. Sie arbeiten auf `EditorState` und brauchen **keine** `EditorView`; deshalb kann Ticket 15 Tastatureingaben darauf abbilden, Ticket 22 sie im Node-Prozess aufrufen, und Spec 002 dieselben benutzen.
- **Die Datentypen als einzige Definition**, in TypeScript, die Ticket 11 unverändert in sein Prisma-Schema abbildet:
  - `Suggestion` — Kennung, Draft, Thread, optionale Begründung, Status, und den erst beim Entscheiden geschriebenen Protokollschnappschuss (US-11.6): die Vorschlagsart und der sie kennzeichnende Text — bei `delete` und `replace` der gelöschte Wortlaut, bei `insert` der eingefügte, bei `setBlockType` Ausgangs- und Zielart. Alle vier Arten müssen sich protokollieren lassen, nicht nur die mit Löschung. Solange der Vorschlag offen ist, stehen Position, Art und Wortlaut **im Dokument**.
  - `Thread` — Kennung, Draft, Art (implizit oder Kommentar), `resolved`, und bei Kommentar-Threads den beim Anlegen verankerten Wortlaut. Der Wortlaut liegt **allein** an der Zeile — die Ankermarke trägt nur die Thread-Kennung —, weil US-17.1 ihn zeigt, nachdem die Marke mit ihrem Text gelöscht wurde — der dritte Korb aus dem Abschnitt *Zustandshaltung* der Spec.
  - `Message` — Kennung, Thread, Verfasser, Text, Zeitpunkt. Der Verfasser ist in dieser Spec immer der Redakteur; die zweite Ausprägung kommt mit Spec 002.
  **Alle Kennungen werden vom Aufrufer erzeugt, nicht von der Datenbank** — die Marke im Dokument trägt die Vorschlagskennung, bevor irgendeine Zeile existiert.
- **Den Zeilenspeicher**: ein Plugin-Zustand dieses Moduls, in den die Kommandos ihre Zeilen über Transaktions-Meta legen. Er trägt nur, was sich nicht aus dem Dokument ableiten lässt und **beim Rückgängig auch nicht zurückgenommen werden muss** — Begründung, Thread-Zugehörigkeit, Nachrichten, Protokollstatus, den Protokollschnappschuss, `Thread.resolved` und den verankerten Wortlaut eines Kommentar-Threads. Wortlaut und Ausgangsblockart liegen bewusst **nicht** hier, sondern an den Auszeichnungen (Ticket 04).
- Eine Fabrik, die das Speicher-Plugin mit einem **Anfangsbestand** erzeugt. Ticket 12 gibt ihr die beim Laden gelesenen Zeilen; ohne sie stünde nach jedem Neuladen ein leerer Bestand.
- Ein Textvorschlag legt seinen impliziten Thread ohne Nachrichten und **ohne eigenen `threadAnchor`** an; seine Position ist die seines Vorschlags.

## Out of scope
- Übernehmen und Verwerfen. Ticket 07.
- Veralten. Ticket 08.
- `setBlockType`. Ticket 10.
- Die Zuordnungsregel. Ticket 09.
- Kommentar-Threads und Nachrichten anlegen. Ticket 19 — hier entstehen nur ihre Typen.

## Verification
- Nach jeder Operation läuft die C-5-Prüffunktion aus Ticket 04.
- **Der Zeilenspeicher löscht nie.** US-8.8 sagt, ein Vorschlag ohne Auszeichnungen „verschwindet" — das ist eine Aussage über die Sichtbarkeit, nicht über die Zeile. Die Zeile bleibt, damit ein Rückgängig den Vorschlag zurückbringen kann; unsichtbar wird er durch die Verbindungsregel in Ticket 17, aufgeräumt durch `reconcile` beim nächsten Laden (Ticket 11). Der Test: anlegen, den eigenen Einfügungstext wieder löschen, Rückgängig — der Vorschlag ist zurück. Wer die Zeile löscht, besteht ihn nicht.
- **Der Zeilenspeicher wird ausdrücklich gegen Rückgängig geprüft**, und zwar auf das, was er *nicht* tut: nach anlegen → erweitern → Rückgängig muss der für „Text geändert" maßgebliche Wortlaut zum Dokument passen. Er tut das, weil er ihn gar nicht führt. Ein Speicher, der ihn führte, wäre ein Vorwärtsfaltung ohne Rücknahme und meldete einen Vorschlag als veraltet, den der Nutzer gerade selbst schreibt.
