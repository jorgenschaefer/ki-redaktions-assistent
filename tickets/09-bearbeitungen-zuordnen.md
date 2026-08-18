---
id: 09
status: todo
depends_on: [08]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Bearbeitungen dem richtigen Vorschlag zuordnen und mehrdeutige ablehnen

## Satisfies
- **US-8.4** – angrenzendes oder inneres Weiterschreiben erweitert denselben Vorschlag
- **US-8.5** – Schreiben abseits offener Vorschläge beginnt einen neuen
- **US-8.6** – eine Bearbeitung, die zwei offene Vorschläge berührt, wird abgelehnt
- **C-1** – Ablehnung bei zwei berührten Vorschlägen, mit Begründung, Dokument unverändert

## Preconditions
- Ticket 07 hat die Fähigkeit bereitgestellt, einen benannten Vorschlag zu erweitern.
- Ticket 08 hat das Fortschreiben des Wortlauts beim Erweitern verankert.

## Touches
- Die Kommandoschicht aus den Tickets 06 und 07, der die Zuordnungsentscheidung vorgeschaltet wird.

## Provides
- Die Zuordnungsregel als **reine Funktion von Dokument und Bereich**: zu welchem offenen Vorschlag eine Bearbeitung gehört, ob sie einen neuen beginnt, oder ob sie abzulehnen ist. Ticket 15 bildet Eingaben darauf ab und trifft diese Entscheidung nicht selbst; Ticket 20 erweitert sie um den Beitritt zu einem Kommentar-Anker.

## Out of scope
- Tastatur-, Eingabe- und Paste-Behandlung. Ticket 15 verdrahtet sie; hier entsteht allein die Entscheidung, die sie befragt.
- Der Modus-Umschalter und die Werkzeugleiste. Ticket 14.
- Die sichtbare Meldung bei einer Ablehnung. Ticket 15 zeigt sie; hier entsteht die Ablehnung mit ihrer Begründung.

## Verification
- Dies ist das unsicherste Stück Logik der Spec und steht deshalb früh und ohne Oberfläche. Ein Halt hier kostet acht Tickets, kein Dutzend.
- **US-8.4/8.5** hängen allein an der Position, nie an Zeit oder Speichervorgängen (C-14). Der Test schreibt, lässt einen Speichervorgang dazwischen laufen und schreibt angrenzend weiter: es muss **ein** Vorschlag bleiben.
- **C-1/US-8.6** decken zwei Fälle ab: eine Auswahl, die die Marken zweier Vorschläge überschneidet, und eine leere Auswahl, die unmittelbar an zwei verschiedene Vorschläge grenzt.
- **Drei Grenzfälle sind einzeln festzuhalten und einzeln zu prüfen:**
  1. Ein Block mit offenem `blockTypeChange` ist **nie ein Erweiterungsziel** und zählt für die Mehrdeutigkeitsprüfung **nicht mit**. Berührt eine Bearbeitung in diesem Block zusätzlich genau einen Textvorschlag, wird dieser erweitert; berührt sie keinen, entsteht ein neuer. _Zählte der Block pauschal als berührt, wäre in jedem Block mit Blockart-Vorschlag jede Bearbeitung mehrdeutig und US-8.4 dort unerfüllbar. Die Nicht-Erweiterbarkeit bleibt nötig: sonst bekäme ein Blockart-Vorschlag eine `insertion`-Marke angehängt — eine Kombination, für die die Ableitung der Vorschlagsart keinen Eintrag hat._
  2. „Unmittelbar angrenzend" endet **an der Blockgrenze**. Ein Vorschlag am Anfang eines Absatzes wird nicht durch eine Eingabe am Ende des vorigen erweitert, sonst bräche C-5.
  3. **Rücktaste bei leerer Auswahl** über unmarkiertem Text ist die häufigste Eingabe des Modus und wird wie US-8.2 mit einem Bereich von einem Zeichen behandelt.
- Die sichtbare Meldung prüft Ticket 15; hier wird die Ablehnung selbst geprüft.
