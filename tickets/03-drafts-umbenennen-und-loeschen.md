---
id: 03
status: todo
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
