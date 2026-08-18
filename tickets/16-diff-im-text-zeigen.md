---
id: 16
status: todo
depends_on: [15]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Den Diff im Fließtext zeigen

## Satisfies
- **US-10.1** – Löschungen als `<del>`, Einfügungen als `<ins>`, nicht allein über Farbe
- **US-10.3** – Blöcke mit offenen Vorschlägen tragen eine Änderungsmarke in der linken Rinne
- **C-11** – semantisches `<del>` / `<ins>` mit `aria-label`

## Preconditions
- Ticket 15 hat den Vorschlagen-Modus fertiggestellt, über den Vorschläge in der Oberfläche entstehen.
- Ticket 04 hat das `toDOM` der Auszeichnungen in unformatierter Fassung bereitgestellt.
- Ticket 10 hat die Abfrage um Vorschläge erweitert, die nur ein `blockTypeChange` tragen — US-10.3 braucht sie für die Rinnenmarke.
- Ticket 12 hat die Lesespalte gebaut.

## Touches
- Das `toDOM` von `insertion` und `deletion`, das Ticket 04 in unformatierter Fassung bereitstellt und das hier Gestaltung und `aria-label` bekommt. Das `toDOM` von `threadAnchor` bleibt neutral — seine Hervorhebung ist eine Dekoration, nicht eine Markeneigenschaft.
- Die Lesespalte aus Ticket 12, die die Rinne bekommt.

## Provides
- Die Diff-Darstellung im Text und die Rinnenmarken, auf die Ticket 17 seine Auswahlkopplung setzt.
- **Die Hervorhebung eines Ankers als Dekoration, nicht als Markeneigenschaft.** Ein erledigter Thread behält seinen Anker im Dokument, wird aber nicht mehr hervorgehoben (US-16.1) — und ob er erledigt ist, steht im Zeilenspeicher, den das `toDOM` einer Marke nicht sieht. Die Hervorhebung entsteht deshalb als Dekorationsmenge über dem Zeilenbestand. **Ein Erledigt-Attribut an der Marke ist ausgeschlossen**: es legte einen Wert ins Dokument, der beim Rückgängig zurückwandern würde, obwohl Erledigen keine Dokumentänderung ist — genau die Vermischung, die der Abschnitt *Zustandshaltung* der Spec verhindert.

## Out of scope
- Die Seitenleiste und die Thread-Karte. Ticket 17.
- Eine Bedienfläche im Fließtext. Die Aktionen liegen auf der Karte, nicht im Text — ADR-0004; eine Fläche im Text hielte dieselben Aktionen doppelt vor und müsste in der Tastaturnavigation zweimal abgedeckt werden.

## Verification
- **US-10.1** und **C-11** werden als DOM-Test auf die erzeugten Elemente geprüft, nicht auf Farben. Die semantischen Elemente sind zugleich die Zugänglichkeitszusage: ein Screenreader liest die Änderung, ohne die Farbe zu sehen.
- Die Ankerdekoration ist hier prüfbar, obwohl Kommentare erst mit Ticket 19 entstehen: die Marke stammt aus Ticket 04, der Zeilenbestand aus der Plugin-Fabrik in Ticket 06. Zwei Fälle — offener Thread hervorgehoben, erledigter nicht.
- **US-10.3** gilt auch für einen Block, der **nur** ein `blockTypeChange` trägt und keine Textmarken — auch er enthält einen offenen Vorschlag.
