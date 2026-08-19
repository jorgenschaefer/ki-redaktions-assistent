---
id: 11
status: done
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

## Record
**Commit:** 9f4bd91
**Decisions:**
- Die vorgeschlagene Blockart geht als gerendertes Attribut (`data-block-type-change`) aus dem Schema heraus und wird von der Gestaltung als Text über den Block gesetzt; ein Dekorations-Plugin abgelehnt, weil es der geteilten Plugin-Liste, gegen die die browserlose Mechanik prüft, eine reine Darstellungssache aufgeladen hätte — `suggestion-markup.ts:141`.
- Die Karte nennt den Übergang als eine Zeile „Absatz → Überschrift 2“ statt als −/+-Paar wie der ältere Entwurf; US-10.2 nennt genau diese Form, und wo Entwurf und Spec auseinandergehen, gilt die Spec — `suggestion-entry.tsx:95`.
- „Der nächste offene Vorschlag derselben Karte“ ist der **hinter** dem entschiedenen. Der erste offene der Karte abgelehnt: ist er nur noch verwerfbar, käme der Fokus bei jeder Entscheidung dorthin zurück und die Karte wäre per Tastatur nicht zu Ende zu bringen — `thread-sidebar.tsx:113`.
- Fokusziele sind die Behälter (Vorschlagszeile, Karte, Überschrift), nicht die Schaltflächen: an einem gesperrten Vorschlag ist „Übernehmen“ deaktiviert und kann den Fokus nicht nehmen — `suggestion-entry.tsx:33`.
- Das nächste Ziel wird im gezeichneten Baum gesucht und nicht in einer Verweisliste: die Frage ist eine nach der Reihenfolge, in der die Karten wirklich stehen — `thread-sidebar.tsx:104`.
- `SuggestionOnCard` hat einen Zustand statt `status` **und** Veralten: die Karte hat dadurch eine Sache zu unterscheiden. `not-ready` kam für das Rendern vor dem fertigen Editor dazu; „markup-gone“ wäre dort eine falsche Behauptung über den Text, „open“ böte ein Übernehmen an, das nicht ginge — `suggestion-on-card.ts:24`.
- Eine Zeile, von der im Dokument nichts mehr steht, bleibt verwerfbar: das Kommando meldet `not-pending`, weil es dort nichts zu tun gibt, und die Zeile wird ohne Protokollschnappschuss verworfen. Gewacht wird über den Status der Zeile, nicht über den Ablehnungsgrund — `use-draft.ts:265`.
- Der Satz zur verlorenen Textstelle steht jetzt an der Karte statt an „KI fragen“ (`askAiHints['without-anchor']` ist `null`). Abweichung von Ticket 10: dort hing er am KI-Zustand und blieb ohne Schlüssel ungesagt, während US-10.4 ihn unabhängig davon verlangt — `ask-ai-state.ts:30`.
- C-9 verlangt `aria-label` „jeweils“; an einer **Überschrift** ersetzte es deren zugänglichen Namen, und in der Überschriftenliste eines Vorlesers stünde statt der Überschrift der Vorschlag. Dort trägt allein das Datenattribut die Auszeichnung; am Absatz bleibt das Label — `suggestion-markup.ts:135`.

**Unresolved:**
- C-16 ist nicht durch die von der Spec verlangte Sichtprüfung bei 1024 px abgedeckt: in dieser Umgebung steht kein Browser zur Verfügung. Gebaut ist es dafür — die Seitenleiste hat ihr festes Maß, die Lesespalte darf schrumpfen (`min-w-0`), und der Diff bricht lange Wörter um. Die Sichtprüfung steht aus.
- `aria-label` an `<del>`, `<ins>` und `<p>` ist von ARIA für diese Rollen untersagt und wird von Vorlesern verworfen; es steht dort, weil C-9 es nennt. Was wirklich trägt, ist anderes: auf der Karte ein nur hörbarer Text je Diff-Zeile, im Fließtext die Semantik von `del`/`ins` samt Durchstreichung und Unterstreichung und am Block der erzeugte Text. Ob C-9 auf dem `aria-label` bestehen will, ist eine Frage an die Spec.
- Eine Karte ohne Anker zeigt ihren eigenen Hinweisstreifen und daneben je Vorschlag einen weiteren, wo dessen Auszeichnung fort ist. Stehen gelassen: die beiden sagen Verschiedenes über Verschiedenes — der eine, dass es die Textstelle nicht mehr gibt, der andere, warum **dieser** Vorschlag gesperrt ist.
- Dass die Fokusnachführung vor dem Zeichnen läuft (`useLayoutEffect`), ist nicht durch einen Test gehalten: jsdom unterscheidet die beiden Effektarten nicht.
- Dieses Ticket ist **ohne Qualitätsprüfung** ausgeliefert — bewusst gegen die Abgabefrist eingetauscht, auf Weisung. Gelaufen ist allein die Code-Review, und die nur in einer Runde.
