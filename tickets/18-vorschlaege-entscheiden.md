---
id: 18
status: todo
depends_on: [17]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Vorschläge in der Seitenleiste entscheiden

## Satisfies
- **US-11.6** – ein entschiedener Vorschlag steht in einem Thread mit Nachrichten als Protokoll ohne Aktionen
- **US-11.7** – ein impliziter Thread ohne Nachrichten verschwindet, wenn sein letzter Vorschlag entschieden ist
- **US-11.8** – nach dem Entscheiden per Tastatur liegt der Fokus auf der nächsten offenen Karte
- **US-13.1** – Rückgängig stellt Text und Auszeichnungen wieder her, die Karte zeigt den Vorschlag wieder offen
- **US-13.2** – der angezeigte Status wird aus den Auszeichnungen abgeleitet
- **US-13.3** – Rückgängig wirkt auch, wenn der Fokus in der Seitenleiste liegt
- **C-12** – Übernehmen und Verwerfen sind per Tastatur erreichbar, der Fokus wandert weiter

## Preconditions
- Ticket 17 hat Karte, Seitenleiste und Verbindungsregel gebaut.
- Ticket 07 hat die Kommandos zum Übernehmen und Verwerfen bereitgestellt.
- Ticket 08 hat die Ablehnung veralteter Vorschläge im Kommando verankert.
- Ticket 04 hat die Ausnahme für Transaktionen der Undo-Historie verankert.

## Touches
- Die Aktionsleiste der Karte aus Ticket 17, deren Schaltflächen Wirkung bekommen.
- Die Seitenleiste aus Ticket 17, aus der Karten verschwinden können.

## Provides
- Eine Rückgängig-Bindung auf Ebene der ganzen Editor-Seite, die greift, solange der Fokus **nicht in einem Texteingabefeld** liegt — Titelfeld (Ticket 03) und Antwortfeld (Ticket 19) behalten ihr eigenes Rückgängig, sonst nimmt ein Tastendruck im Antwortfeld eine Dokumentänderung zurück statt der Eingabe. Der Textbereich selbst ist ausgenommen — er trägt bereits die Belegung der Undo-Historie, und eine zweite darüber nähme zwei Schritte je Tastendruck zurück. Ohne sie ist Rückgängig unerreichbar, sobald C-12 den Fokus auf die nächste Karte gesetzt hat — also genau auf dem Weg, für den US-13 existiert.
- Die Statusableitung aus den Auszeichnungen als laufende, **reine** Berechnung bei jeder Dokumentänderung — sie verändert nichts. Ticket 21 liest sie für die Sammelaktionen mit.
- Den Veralten-Zustand der Karte: Warnstreifen, ursprünglicher Wortlaut, gesperrtes Übernehmen, verbleibendes Verwerfen.

## Out of scope
- Sammelaktionen. Ticket 21.
- Eine dokumentweite Sammelaktion. In den Non-Goals ausgeschlossen und zurückgestellt — sie arbeitet gegen den Kerngedanken, dass jeder Vorschlag eine eigene Entscheidung ist.
- Eine eigene Versionshistorie oder eine Aktion „Übernahme rückgängig". Rückgängig ist die Undo-Historie des Editors, kein zweiter Mechanismus.
- Ein Protokolleintrag für einen entschiedenen Vorschlag ohne Kommentar. Die Karte verschwindet; so steht es in den bekannten Einschränkungen der README. Die Zeile bleibt, damit das Rückgängig die Karte zurückbringen kann.

## Verification
- **US-13.1** ist der Test, an dem die Ausnahme aus C-2 hängt. Rückgängig fügt ausgezeichneten Text über eine eigene Transaktion wieder ein; entfernte das Invarianten-Plugin dabei die Auszeichnungen, käme der Text zurück und der Vorschlag nicht. Der Test läuft für **jede** Entscheidungsart: Einfügung übernommen, Einfügung verworfen, Löschung übernommen, Löschung verworfen, Blockart übernommen.
- **US-13.2** wird gegen den abgeleiteten, nicht den gespeicherten Status geprüft: nach dem Rückgängig steht die Karte wieder offen, obwohl die Zeile noch „entschieden" sagt. Ticket 11 behandelt diesen Zustand ausdrücklich nicht als Widerspruchsfall, er überlebt also einen Speichervorgang.
- **US-13.3** wird als Folge von C-12 geprüft, nicht getrennt davon: entscheiden per Tastatur, Fokus wandert auf die nächste Karte, dann Rückgängig — der Vorschlag ist zurück. Ein Test, der vorher in den Textbereich klickt, prüft das Gegenteil von dem, was gemeint ist.
- **C-12** setzt voraus, dass die in Ticket 17 deaktivierten Schaltflächen hier aktiv und damit erst jetzt in der Tabreihenfolge sind. Die Fokusprüfung gehört deshalb hierher und nicht dorthin.
