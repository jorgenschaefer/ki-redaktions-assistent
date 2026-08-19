---
id: 06
status: todo
depends_on: [04]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Eine Änderungsanweisung in Vorschlagsauszeichnungen übersetzen

## Satisfies
- **US-7.1** — gemeinsamer Anfang und gemeinsames Ende werden abgeschnitten
- **US-7.2** — leerer Ersatz ergibt einen reinen `delete`
- **US-7.3** — leeres Zitat ergibt einen reinen `insert`
- **US-7.4** — bleibt beides, ergibt es einen `replace`
- **US-7.5** — `{ type: "block" }` setzt das `blockTypeChange`-Attribut; ein Block in einem Listenpunkt wird verworfen
- **US-7.6** — eine Anweisung über eine Blockgrenze wird verworfen
- **US-7.7** — eine Anweisung, die Auszeichnungen eines offenen Vorschlags überschneidet, wird mit `overlaps-pending` abgelehnt
- **US-7.8** — mehrere Anweisungen werden nacheinander gegen den jeweils neuen Stand geprüft
- **C-4** — die Invariante gilt nach jeder Operation
- **C-8** — die Klartextprojektion behandelt Blockgrenzen als Trenner
- **C-18** — ein Vorschlag ändert Text nur innerhalb eines Textblocks

## Preconditions
- Ticket 04 stellt die vier Auszeichnungen mit Kennung, Wortlaut und Ausgangsblockart, den Markenwächter, die Invarianten-Prüffunktion und den browserlosen `EditorState` bereit.

Dieses Ticket braucht weder den Editor noch die Datenbank. Es steht bewusst früh: es trägt die meiste Unsicherheit des ganzen Laufs, und ein Halt hier kostet ein Ticket statt fünf.

## Touches
- Die Invarianten-Prüffunktion aus Ticket 04, die jeder neue Test nach jeder Operation aufruft.
- Der Markenwächter aus Ticket 04 verwirft Auszeichnungen aus jeder Transaktion, die seinen Meta-Marker nicht trägt. **Jedes Kommando dieses Tickets muss ihn setzen**, sonst räumt der Wächter genau das wieder weg, was das Kommando gerade gesetzt hat.
- Die `BlockKind`-Aufzählung aus Ticket 04 (`paragraph`, `heading2`, `heading3`) braucht eine Übersetzung auf die Knoten des Schemas, das `heading` mit `level` führt. Es gibt sie noch nirgends; sie entsteht hier und wird in Ticket 08 beim Übernehmen wieder gebraucht.

## Provides
- Die Klartextprojektion `committedText` — das Dokument ohne offene Einfügungen und mit offenen Löschungen — und die Möglichkeit, sie auf einen Bereich einzuschränken. Sie ist die einzige Textquelle für den verankerten Wortlaut (Ticket 07), die Zitatauflösung (Ticket 10) und die Veralten-Erkennung (Ticket 09).
- Benannte Kommandos, die eine Änderungsanweisung in Auszeichnungen übersetzen, jeweils gegen einen nackten `EditorState` aufrufbar und ohne Kenntnis von React, Browser oder Modell. Sie sind **keine** ProseMirror-`Command`s: US-7.8 verlangt, mehrere Anweisungen gegen den jeweils fortgeschriebenen Stand zu prüfen, und der Erfolgswert trägt mehr als ein `boolean`. Die Form muss ein Verketten ohne `EditorView` erlauben.
- **Der Erfolgswert eines Kommandos beschreibt den entstandenen Vorschlag**, nicht nur die Transaktion: seine Kennung, seine aus den gesetzten Auszeichnungen abgeleitete Art und die durchgereichte Begründung. Die Kennung entsteht **im Kommando** und steht damit in den Marken, bevor eine Datenbankzeile existiert — die `Suggestion`-Zeile aus Ticket 08 übernimmt sie, statt eine eigene zu vergeben. _Why: die Begründung hat im Dokument keinen Platz — keine der vier Auszeichnungen trägt ein Feld dafür —, und ein Aufrufer, der nur eine Transaktion zurückbekäme, müsste das Dokument mit sich selbst vergleichen, um zu erfahren, was gerade entstanden ist. Den Schreibweg stellt Ticket 08 bereit; Ticket 10 und der Seed aus Ticket 12 benutzen denselben._
- Die Ablehnungen sind **benannt und unterscheidbar** — `overlaps-pending`, Blockgrenze, Zitat nicht gefunden, Zitat mehrdeutig, Zielblock in einem Listenpunkt —, weil Ticket 10 dem Redakteur einzeln sagen muss, welche Anweisung warum verworfen wurde.
- **Die Zitatauflösung liegt im Kommando**, nicht bei seinem Aufrufer: das Kommando bekommt die Spanne, in der gesucht werden darf, und den Text der Anweisung. Ticket 10 leitet nur weiter und berichtet.

## Out of scope
- Übernehmen und Verwerfen — Ticket 08.
- Die Veralten-Erkennung — Ticket 09. Der Wortlaut wird hier beim Anlegen **festgehalten**, aber nirgends verglichen.
- Jeder Modellaufruf und jede Netzwerkarbeit. Dieses Ticket kennt nur die Datenform der Anweisung, nicht ihre Herkunft.
- Persistenz. Es entstehen Auszeichnungen im Dokument, keine Datenbankzeilen — Ticket 08 legt die `Suggestion`-Entität an. Ein Vorschlag hat hier eine Kennung und Marken, sonst nichts.
- Threads. Eine Anweisung wird zu Auszeichnungen, ohne zu wissen, wem sie gehört — Ticket 07 hängt sie an einen Thread.
- Jede Darstellung. Kein `<del>`/`<ins>`-Styling, keine Karte — Ticket 11.
- Eine Ähnlichkeitssuche oder ein zweiter Versuch bei nicht auflösbarem Zitat. Zurückgestellt.

## Verification
- Jede Prüfung dieses Tickets läuft gegen einen nackten `EditorState`, ohne Browser und ohne React. Das ist ein Erfolgskriterium der Spec, kein Stilwunsch.
- Nach **jeder** Operation ruft der Test die Invarianten-Prüffunktion auf und erwartet Stille. US-7.8 ist genau dieser Test über eine Folge von Anweisungen.
- US-7.7 pinnt für beide Vorschlagsformen: für Marken über die Bereichsüberschneidung, und für `{ type: "block" }` darüber, dass ein Block mit vorhandenem `blockTypeChange`-Attribut abgelehnt wird statt überschrieben. Der zweite Fall hinterlässt im Dokument keine Spur, wenn er falsch gebaut ist — die Invariantenprüfung kann ihn nicht fangen, ein Test auf die Ablehnung schon.
- C-8 pinnt an den Beispielen der Spec, nicht an selbst gewählten.
- **Der festgehaltene Wortlaut ist der `committedText` des Bereichs, den die Löschmarken am Ende tatsächlich überdecken — also das Zitat *nach* dem Abschneiden aus US-7.1, nicht das Zitat der Anweisung.** Trägt jede Marke desselben Vorschlags denselben Wert. _Why: Ticket 09 vergleicht später genau diesen Bereich. Legte dieses Ticket das ungetrimmte `quote` ab, wäre jeder frisch erzeugte `replace` in dem Augenblick veraltet, in dem Ticket 09 landet — `„müssen"` gegen `„Parkbetreiber müssen"` —, und weder hier noch dort fiele es auf, weil Ticket 09 seine Dokumente von Hand baut._
- **Jede erzeugte `deletion`-Marke trägt diesen Wortlaut**, und ein Test hält das fest. Die Invarianten-Prüffunktion aus Ticket 04 prüft ihn **nicht** — sie sieht bei der Löschmarke nur die Kennung. Ohne einen eigenen Test kann dieses Ticket durchweg grün Marken mit leerem Wortlaut liefern, und es fiele erst in Ticket 09 auf, wo die Veralten-Erkennung darauf steht.
- Der Erfolgswert wird mitgeprüft: nach einem Kommando müssen Kennung und abgeleitete Art zu den Auszeichnungen passen, die tatsächlich im Dokument stehen.
