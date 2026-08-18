---
id: 22
status: todo
depends_on: [21]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Demo-Inhalte für einen frischen Clone ausliefern

## Satisfies
- **US-21.1** – Demo-Draft zu Stadtbäumen mit `replace`, `setBlockType`, Kommentar-Thread mit Verlauf und daran hängendem Vorschlag
- **US-21.2** – erzeugt durch Aufruf der Modulkommandos, nicht als handgeschriebenes JSON
- **US-21.3** – nach dem Löschen erscheint der Empty State, die Inhalte kehren nicht zurück
- **C-15** – der Clean-Clone-Lauf erzeugt die Inhalte im Migrationsschritt

## Preconditions
- Ticket 01 hat die Seedschicht als Mechanik ohne Inhalt angelegt.
- Ticket 04 hat den Weg bereitgestellt, einen vollständig bestückten `EditorState` ohne Browser zu bauen.
- Tickets 06, 07 und 10 haben die Kommandos samt Zeilenspeicher bereitgestellt.
- Ticket 19 hat die Kommandos für Kommentar-Threads und Nachrichten bereitgestellt.
- Ticket 20 hat den Beitritt eines Vorschlags zu einem Kommentar-Anker bereitgestellt.
- Ticket 11 hat die Persistenz des gesamten Draft-Zustands bereitgestellt.

## Touches
- Den Seed-Läufer aus Ticket 01, der seinen Inhalt bekommt.

## Provides
- Nichts, was ein späteres Ticket konsumiert. Dies ist das letzte Ticket des Laufs.

## Out of scope
- Ein wiederholtes Einspielen. Der Seed läuft nur, wenn `prisma migrate dev` eine Migration anwendet — also einmal beim Anlegen der Datenbank. Ein gelöschter Demo-Draft bleibt gelöscht, sonst wäre der Empty State aus US-1.2 nie erreichbar.
- Demo-Inhalte für die KI. Es gibt in dieser Spec keine.
- Ein Demo- oder Mock-Modus als Betriebsmodus. Zurückgestellt.

## Verification
- **US-21.2** ist der eigentliche Inhalt dieses Tickets. Handgeschriebenes JSON mit Auszeichnungen ist der einfachste Weg, ein inkonsistentes Dokument in einen frischen Clone zu liefern — die Marken wären ohne die Invariante aus C-5 gesetzt und ohne den Wortlaut, den Ticket 04 an ihnen führt, und die Clean-Clone-Prüfung bemerkte es nicht. Der Seed baut den Zustand deshalb über dieselben Kommandos, die ein Nutzer auslöst — im Node-Prozess, ohne React und ohne `EditorView`, auf dem `EditorState` aus Ticket 04.
- Der Beleg ist doppelt: die C-5-Prüffunktion aus Ticket 04 läuft über das erzeugte Dokument, und `reconcile` aus Ticket 11 findet darauf nichts zu bereinigen.
