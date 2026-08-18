---
id: 13
status: todo
depends_on: [12]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Den Stand automatisch speichern und Speicherfehler sichtbar machen

## Satisfies
- **US-6.1** – entprelltes Speichern des gesamten Stands, Kopfbereich zeigt „Gespeichert"
- **US-6.2** – ausstehender Speichervorgang wird beim Verlassen ausgelöst
- **US-6.5** – ein frisch geladener Draft ist nicht ungespeichert, und ein sofortiges Rückgängig bewirkt nichts
- **US-20.1** – gescheitertes Speichern zeigt dauerhaft „Nicht gespeichert" mit erneutem Versuch
- **US-20.2** – der gelungene Versuch schaltet zurück auf „Gespeichert"
- **C-14** – Entprellung, sofortiges Auslösen beim Verlassen, kein Einfluss auf Zuordnung oder Wortlaut

## Preconditions
- Ticket 12 hat den Editor, den befüllten Zeilenspeicher und den Lesezugang dazu bereitgestellt.
- Ticket 11 hat die Persistenz in einem Vorgang und den vorgeschalteten `reconcile` bereitgestellt.

## Touches
- Den Kopfbereich aus Ticket 02, der um den Speicherstatus wächst.
- Den Editor aus Ticket 12, dessen Änderungen das Speichern auslösen.

## Provides
- Das Autospeichern des gesamten Draft-Zustands samt sichtbarem Status, auf das alle folgenden Oberflächen-Tickets sich verlassen, statt eigene Speicherwege zu bauen.

## Out of scope
- Ein Konfliktschutz für zwei gleichzeitig offene Tabs. Zurückgestellt; die Einschränkung steht in der README.
- Ein manueller Speicherbefehl.

## Verification
- **Der Auslöser hängt nicht am Dokument allein.** Eine Nachricht (Ticket 19) und ein Thread-Zustand (Ticket 21) ändern nur den Zeilenspeicher, nicht den Dokumentinhalt; wer nur auf Dokumentänderungen hört, verliert sie beim Neuladen. Der Auslöser beobachtet Dokument **und** Zeilenspeicher.
- **US-6.5** belegt die serverseitige Ausführung von `reconcile`. Liefe es im Editor, wäre seine Änderung der erste Eintrag der Undo-Historie: der frisch geladene Draft wäre ungespeichert, das Autospeichern feuerte ungefragt, und ein Rückgängig brächte die entfernten Auszeichnungen zurück, die `reconcile` sofort wieder entfernte. Der Test prüft alle drei Folgen an einem Draft, dessen **gespeicherter Zustand einen Bereinigungsfall enthält** — sonst prüft er nichts.
- **C-14** wird mit gefälschten Zeitgebern geprüft: dieselbe Eingabefolge ergibt mit und ohne zwischenzeitliches Speichern dasselbe Ergebnis.
