---
id: 17
status: todo
depends_on: [16]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Offene Vorschläge in der Seitenleiste sehen

## Satisfies
- **US-1.3** – der geöffnete Draft zeigt Dokument, Threads und Vorschläge
- **US-10.2** – je Thread eine Karte in Dokumentreihenfolge mit Art, Wortlaut, Diff und Aktionsleiste
- **US-10.4** – Auswahl koppelt Karte und Textstelle in beide Richtungen
- **US-10.5** – Empty State der Seitenleiste
- **US-12.4** – ein Vorschlag, dessen Zieltext ganz gelöscht wurde, verschwindet aus der Seitenleiste
- **C-16** – die zweispaltige Ansicht mit fester Seitenleiste funktioniert ab 1024 px

## Preconditions
- Ticket 16 hat die Diff-Darstellung im Text gebaut.
- Ticket 07 hat die Abfrage der offenen Vorschläge mit ihren Bereichen bereitgestellt.
- Ticket 12 hat den befüllten Zeilenspeicher bereitgestellt.
- Ticket 08 hat die Veralten-Eigenschaft bereitgestellt.

## Touches
- Die Editor-Seite aus Ticket 12, die um die zweite Spalte wächst.

## Provides
- **Die Verbindungsregel für Karten**, die zwei Quellen zusammenführt: den Zeilenspeicher (Begründung, Nachrichten, Protokollstatus) und die Auszeichnungen im Dokument (Position, Wortlaut, Vorschlagsart). Eine offene Zeile **ohne** Auszeichnungen erzeugt keine Karte — so verschwindet ein Vorschlag, dessen Zieltext gelöscht wurde, ohne dass irgendwer etwas löschen muss. Ticket 18 hängt seine Entscheidungen daran, Ticket 20 und 21 ihre Sonderfälle.
- Die Thread-Karte als **eine** Komponente für alle Fälle, mit den Zuständen offen, ausgewählt und entschieden. Tickets 18 bis 21 ergänzen Veralten, Verlauf, ankerlos und Sammelaktionen, statt eigene Kartenvarianten zu bauen.
- Die Sortierregel der Seitenleiste: Threads mit Position in Dokumentreihenfolge; Threads ohne Position dahinter. Ticket 19 sortiert Kommentar-Threads über ihren Anker ein, Ticket 20 die ankerlosen, Ticket 21 die erledigten.
- Die Kopplung zwischen Textstelle und Karte in beide Richtungen.

## Out of scope
- Die **Wirkung** von Übernehmen und Verwerfen. Die Aktionsleiste entsteht hier mit sichtbaren, **deaktivierten** Schaltflächen; Ticket 18 verdrahtet sie. Ein leerer Platzhalter erfüllt US-10.2 nicht, eine funktionierende Schaltfläche greift Ticket 18 vor.
- Der Veralten-Zustand der Karte. Ticket 18.
- Nachrichtenverlauf und Antwortfeld. Ticket 19.
- Erledigte Threads. Ticket 21.

## Verification
- **US-12.4 wird hier vollständig hergestellt, nicht nur gezeigt.** Die Zeile bleibt bestehen — Ticket 06 löscht nie, damit ein Rückgängig den Vorschlag zurückbringen kann —, und allein die Verbindungsregel lässt die Karte verschwinden. Der Test löscht den Zieltext im Bearbeiten-Modus, prüft, dass die Karte weg ist, und prüft nach einem Rückgängig, dass sie wieder da ist.
- **US-10.2** braucht zwei Sonderfälle: ein Vorschlag der Art `insert` hat keinen zitierten Wortlaut und zeigt stattdessen den vorgeschlagenen Text; ein Thread, dessen Vorschläge alle entschieden sind, hat keine Position und fällt unter die zweite Hälfte der Sortierregel.
- Trägt ein Thread mehrere Vorschläge (nur über Ticket 20 erreichbar), zeigt die Karte einen Diff-Block je Vorschlag mit je eigenem Art-Etikett, nicht ein gemeinsames.
- Der Diff-Text einer Karte kommt aus den ausgezeichneten Bereichen im Dokument, nicht aus dem Zeilenspeicher — dieselbe Quelle, die der Fließtext zeigt.
