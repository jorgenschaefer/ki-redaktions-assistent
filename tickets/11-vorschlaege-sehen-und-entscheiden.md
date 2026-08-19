---
id: 11
status: todo
depends_on: [09, 10]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Vorschläge im Text und auf der Karte sehen und entscheiden

## Satisfies
- **US-10.1** — Löschungen durchgestrichen, Einfügungen unterstrichen, jeweils mit `aria-label`
- **US-10.2** — eine vorgeschlagene Blockart ist am Block erkennbar, ohne allein auf Farbe zu beruhen, und die Karte nennt den Übergang in Worten
- **US-10.3** — die Karte zeigt verankerten Wortlaut, Verlauf und je Vorschlag Begründung mit Übernehmen und Verwerfen
- **US-10.4** — ein Thread ohne Anker zeigt seinen gespeicherten Wortlaut mit Hinweis und sortiert ans Ende
- **US-2.6** — nach einer Entscheidung ist der neue Stand geschrieben
- **C-9** — die Darstellung beruht nicht allein auf Farbe
- **C-10** — jede Aktion ist per Tastatur erreichbar, der Fokus wandert nach dem Entscheiden auf die nächste Karte
- **C-16** — das Layout trägt ab 1024 px

## Preconditions
- Ticket 09 stellt die Veralten-Erkennung als abfragbare Ableitung bereit.
- Ticket 10 stellt den Weg bereit, auf dem Vorschläge im Thread entstehen.
- Ticket 08 stellt die Kommandos zum Übernehmen und Verwerfen bereit.
- Ticket 07 stellt die Seitenleiste, die Karte und die Dokumentreihenfolge bereit.

## Touches
- Die Thread-Karte aus Ticket 07, die um den Diff-Block je Vorschlag, die Aktionsleiste und den Warnstreifen wächst.
- Die Sortierung der Seitenleiste aus Ticket 07, die den ankerlosen Fall bekommt.
- Die Gestaltungssprache: die Korrekturfarben liegen als Tokens bereit und werden hier zum ersten Mal benutzt.
- Der Speicherweg, der um den Auslöser „entschieden" wächst.

## Provides
- Die vollständige Karte in allen Zuständen: offen, veraltet, entschieden als Protokoll, ankerlos.

## Out of scope
- Sammelaktionen je Thread und ein dokumentweites „Alle übernehmen". Beides zurückgestellt; jeder Vorschlag ist eine eigene Entscheidung, und das ist der Kerngedanke.
- Ein Erledigen-Schalter. Non-goal.
- Aktionen im Fließtext. Übernehmen und Verwerfen stehen auf der Karte, nicht im Text.
- Ein Zeichenzähler im Kopfbereich. Non-goal.
- Mobile Ausarbeitung unter 1024 px.

## Verification
- US-10.1 und C-9 pinnen am erzeugten DOM: `<del>` und `<ins>` mit `aria-label`. Eine Prüfung auf die Farbklasse genügt nicht — die Anforderung ist gerade, dass Farbe allein nicht trägt.
- C-10 pinnt mit Tastaturnavigation, einschließlich der Fokuswanderung nach dem Entscheiden. **Die Reihenfolge ist: der nächste offene Vorschlag derselben Karte; ist keiner mehr da, die nächste Karte; ist keine mehr da, die Überschrift der Seitenleiste.** Ohne diese Festlegung rät jede Umsetzung anders, und der Test pinnt die Raterei. Diese Wanderung ist auch der Grund für US-2.6: der Fokus bleibt in der Seitenleiste, das Textfeld verliert ihn nie, und ohne eigenen Auslöser überstünde von mehreren Entscheidungen hintereinander keine einzige einen Reload.
- US-10.4 braucht einen Thread, dessen Ankermarke aus dem Dokument verschwunden ist, während seine Zeile steht — der Zustand, den das Löschen der Textstelle erzeugt.
