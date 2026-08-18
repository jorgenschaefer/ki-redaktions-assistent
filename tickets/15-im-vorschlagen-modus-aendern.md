---
id: 15
status: todo
depends_on: [14]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Im Vorschlagen-Modus tippen, löschen und einfügen

## Satisfies
- **US-8.9** – Rücktaste über `deletion`-Text bewegt nur den Cursor
- **US-8.11** – Paste wird als Einfügung vorgeschlagen, Absatzumbrüche werden zu Leerzeichen

## Preconditions
- Ticket 14 hat den Modus als Plugin-Zustand und seine Sperren bereitgestellt.
- Ticket 09 hat die Zuordnungsregel bereitgestellt.
- Tickets 06, 07 und 10 haben die Kommandos bereitgestellt, die Auszeichnungen setzen.

## Touches
- Den Editor aus Ticket 12, dem ein Plugin für die produktive Eingabebehandlung zuwächst.

## Provides
- Die Abbildung von Tastatur-, Eingabe- und Paste-Ereignissen auf die Zuordnungsregel aus Ticket 09 und die Kommandos aus den Tickets 06, 07 und 10, samt der sichtbaren Meldung bei einer abgelehnten Bearbeitung.

## Out of scope
- Auszeichnungen setzen oder entfernen. Das tun ausschließlich die Kommandos. Ein zweiter Schreibweg nähme dem Zuschnitt seinen Zweck: Spec 002 ruft dieselben Kommandos auf, und nur deshalb beweist dieser Schritt die Schnittstelle.
- Entscheiden, welchem Vorschlag eine Bearbeitung zufällt. Ticket 09 — hier befragt, nicht wiederholt.
- Absatzumbrüche als Vorschlag. Die Eingabetaste ist in Ticket 14 gesperrt; ein Paste darf die Sperre nicht umgehen.

## Verification
- **Der Einfügeweg ist die Falle dieses Tickets.** Ein `transformPasted`, das Einfügungsmarken setzt, hilft nicht: der eingefügte Inhalt kommt über die editoreigene Paste-Transaktion, die weder den Modul- noch den Historien-Marker trägt, und C-2 aus Ticket 04 entfernt die Marken sofort wieder — US-8.11 scheitert lautlos. Der Einfügevorgang im Vorschlagen-Modus muss deshalb über die Paste-**Behandlung** laufen und das Einfüge-Kommando aus Ticket 06 mit dem Modul-Marker dispatchen. Absatzumbrüche werden dabei zu Leerzeichen. Der Test fügt in **beiden** Modi ein und prüft beide Ergebnisse.
- **Drei Eingabewege umgehen `handleTextInput` und `handleKeyDown` und sind einzeln zu schließen**, sonst schreiben sie im Vorschlagen-Modus unmarkierten Text mitten ins Dokument — genau das, was US-8 verhindern soll: die Komposition über IME und Akzenttasten, das Ausschneiden, und das Ziehen von Text innerhalb des Dokuments. Je ein Test.
- Die Kriterien US-8.1 bis US-8.8 sind in den Tickets 06 bis 09 gegen einen nackten `EditorState` geprüft. Hier ist zu belegen, dass eine echte Eingabe denselben Weg nimmt: ein Test je Eingabeart — Zeichen, Rücktaste, Entfernen, Paste.
- Die sichtbare Meldung zu **US-8.6** und **C-1** wird hier geprüft; die Ablehnung selbst gehört Ticket 09.
