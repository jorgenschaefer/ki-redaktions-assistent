---
id: 07
status: todo
depends_on: [05, 06]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Eine Textstelle markieren und in einem Thread kommentieren

## Satisfies
- **US-3.1** — Auswahl kommentieren erzeugt Thread, `threadAnchor` und verankerten Wortlaut
- **US-3.2** — bei leerer Auswahl ist die Aktion nicht verfügbar
- **US-3.3** — Anker dürfen einander überlappen
- **US-4.1** — Antworten hängen chronologisch an und sind danach unveränderlich
- **US-5.1** — einen Thread ohne offene Vorschläge löschen lässt den Text unberührt
- **US-5.3** — Löschen fragt nicht nach
- **US-10.5** — Threads stehen in der Reihenfolge ihrer Position im Text
- **US-12.2** — ein Draft ohne Threads erklärt in der Seitenleiste, wie man beginnt
- **C-3** — auch `threadAnchor` setzt `excludes: ''` und `inclusive: false`
- **C-7** — ein Speichervorgang schreibt Dokument, Threads und Nachrichten in einer Transaktion
- **C-11** — jeder Server-Endpunkt validiert seine Eingabe

## Preconditions
- Ticket 05 stellt den montierten Editor, die Werkzeugleiste und den Speicherweg für das Dokument bereit.
- Ticket 06 stellt die Klartextprojektion `committedText` bereit, eingeschränkt auf einen Bereich. Der verankerte Wortlaut eines Threads ist diese Projektion über die Auswahl, nicht ihr roher Text — liegt eine offene Einfügung darin, gehört ihr Text nicht dazu.
- Ticket 04 stellt die `threadAnchor`-Marke bereit.

## Touches
- Die `threadAnchor`-Marke aus Ticket 04: sie muss `excludes: ''` tragen, damit zwei Anker nebeneinander bestehen können. Der gebaute Code setzt es bereits über die geteilten Markeneinstellungen — der Test dazu fehlt und gehört hierher.
- Das Prisma-Schema, das bisher nur `Draft` kennt.
- Der Speicherweg aus Ticket 05, der jetzt mehr als das Dokument schreibt.
- Die Editor-Seite, die zweispaltig wird.

## Provides
- Die Entitäten `Thread` und `Message` am `Draft`-Aggregat, die mit ihm fallen. Ein Thread trägt den beim Anlegen einmal festgehaltenen verankerten Wortlaut und hat weder `kind` noch `resolved`.
- Der Begriff *markierte Stelle* als auswertbare Größe: die Spanne von der ersten bis zur letzten `threadAnchor`-Marke eines Threads. Ihr Text ist die `committedText`-Projektion aus Ticket 06 über diese Spanne. Ticket 10 löst Zitate darin auf.
- Eine Seitenleiste, die Threads in Dokumentreihenfolge zeigt, mit einer Karte je Thread und einem Antwortfeld.
- **Ein Kommando, das einen Thread über einer Spanne verankert, ohne Browser** — gegen einen nackten `EditorState` aufrufbar wie die Vorschlagskommandos. Die Oberfläche ist ein dünner Aufrufer darüber. _Why: Ticket 12 muss einen verankerten Thread aus dem Seed unter `tsx` erzeugen; ohne diesen Weg bliebe ihm nur handgeschriebenes JSON, das US-11.4 gerade verbietet._
- Ein Speichervorgang, der Dokument, Threads und Nachrichten in **einer** Transaktion schreibt.

## Out of scope
- Vorschläge jeder Art. Die Karte zeigt in diesem Ticket nur den verankerten Wortlaut und den Verlauf.
- „KI fragen" — Ticket 10. Auch keine Schaltfläche, die nichts tut.
- Das Verwerfen offener Vorschläge beim Löschen eines Threads (US-5.2) — Ticket 08, wenn es Vorschläge gibt.
- Erledigen und Wiederöffnen von Threads. Non-goal; es gibt nur Löschen.
- Der Fall „Anker verloren" (US-10.4) — Ticket 11.

## Verification
- US-3.3 pinnt an der Markenspezifikation, nicht an der Oberfläche: zwei `threadAnchor`-Marken verschiedener Threads über demselben Text dürfen einander nicht verdrängen. Ohne `excludes: ''` verschwindet der erste Anker lautlos, und genau das muss der Test sehen.
- US-10.5 braucht einen Stichentscheid für zwei Anker an derselben Anfangsposition; die Spec nennt die Anlegereihenfolge.
- C-7 pinnt mit einem erzwungenen Fehler in der Mitte: nichts ist geschrieben.
- **Der verankerte Wortlaut wird gegen einen Anker geprüft, in dem eine offene Einfügung liegt.** Er ist die `committedText`-Projektion über die Spanne, nicht ihr roher Text — `textBetween` nähme den Text der Einfügung mit auf, der nie festgeschrieben wurde, und der Thread trüge fortan ein Zitat, das im Dokument so nie stand. Ein Test ohne offene Vorschläge im Anker fängt diesen Unterschied nicht.
- Ebenso gepinnt: die Spanne der markierten Stelle reicht von der **ersten bis zur letzten** Ankermarke, auch wenn der Redakteur mitten hineingetippt hat und die Marke dort ein Loch hat.
