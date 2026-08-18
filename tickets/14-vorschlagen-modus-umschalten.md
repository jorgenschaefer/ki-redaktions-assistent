---
id: 14
status: todo
depends_on: [13]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# In den Vorschlagen-Modus wechseln und sperren, was er nicht kann

## Satisfies
- **US-7.1** – der Umschalter wechselt den Modus sichtbar
- **US-7.2** – Fett, Kursiv und Aufzählung sind gesperrt und erklären sich
- **US-7.3** – die Eingabetaste erzeugt keinen Absatzumbruch
- **US-7.4** – offene Vorschläge überstehen den Moduswechsel
- **US-7.5** – nach dem Neuladen steht der Bearbeiten-Modus
- **US-9.2** – bei blockübergreifender Auswahl ist die Blockart-Aktion nicht verfügbar

## Preconditions
- Ticket 12 hat Editor, Werkzeugleiste und Lesespalte gebaut.
- Ticket 10 hat das Blockart-Kommando samt Ablehnung mehrblockiger Bereiche und die Blockart-Aufzählung bereitgestellt.

## Touches
- Die Werkzeugleiste aus Ticket 12, die Umschalter, Hinweisstreifen und Sperren bekommt.
- Die Tastaturbelegung und die Eingaberegeln des Editors aus Ticket 12.

## Provides
- Den Modus als Zustand **im Plugin-Bereich des Editors**, nicht allein in React — Ticket 15 muss ihn innerhalb der ProseMirror-Behandlungsfunktionen lesen können, wo React-Zustand nicht zur Verfügung steht.
- **Die Sperren des Modus, vollständig.** Drei Wege führen an einer deaktivierten Schaltfläche vorbei und werden alle geschlossen: die Tastenkürzel für Fett, Kursiv und Aufzählung; die Eingabetaste; und die **Eingaberegeln**, mit denen `## ` eine Überschrift und `- ` eine Aufzählung erzeugen. Die **Überschriften-Kürzel werden nicht gesperrt, sondern umgeleitet** — H2 und H3 sind im Vorschlagen-Modus die produktive Aktion (US-9.1), nicht eine verbotene; ihre Schaltflächen bleiben aktiv, also gehört ihr Kürzel auf dasselbe Kommando. Die Sperre der Eingaberegeln muss vor ihnen greifen, so wie Ticket 15 seine Eingabebehandlung vor die des Moduls setzt.
- Die Verdrahtung der Blockart-Schaltflächen auf das Kommando aus Ticket 10.

## Out of scope
- Die **produktive** Eingabebehandlung — Tippen, Löschen, Einfügen, die Vorschläge erzeugen. Ticket 15. Hier entsteht nur, was der Modus **verhindert**.
- Vorgeschlagene Zeichenformatierung und Listenstruktur. Beide gesperrt, beide zurückgestellt. Die Schaltflächen werden **deaktiviert, nicht ausgeblendet**, und erklären sich beim Zeigen — eine verschwundene Schaltfläche liest sich als unfertig, eine deaktivierte mit Begründung als Entscheidung.
- Die Darstellung der entstehenden Vorschläge. Tickets 16 und 17.

## Verification
- **US-7.2 wird dreifach geprüft** — Schaltfläche deaktiviert, Tastenkürzel wirkungslos, Eingaberegel wirkungslos. Nur die letzten beiden fangen die Wege, die ein geübter Nutzer tatsächlich nimmt; eine allein bestandene erste Prüfung verdeckt sie. Gesperrt ist die Eingaberegel `## `, umgeleitet nur das Kürzel Mod-Alt-2 — beides wird einzeln geprüft.
- **US-7.5** wird gegen einen Draft mit offenen Vorschlägen geprüft: der Modus wird nicht persistiert.
- Der Hinweisstreifen nennt alle drei Sperren — Absatzumbruch, Zeichenformat, Aufzählung.
