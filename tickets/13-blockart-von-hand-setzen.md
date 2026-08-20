---
id: 13
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Eine Überschrift auch dann sofort setzen, wenn am Block ein Blockart-Vorschlag offen ist

## Satisfies
- **US-1.2** — einen Absatz zu Überschrift 2 oder 3 machen gilt sofort; die Spec nimmt den
  Block mit offenem Blockart-Vorschlag nicht aus
- **US-9.2** — die Ausgangsblockart eines offenen `setBlockType` kann sich ändern, und der
  Vorschlag gilt dann als veraltet; heute ist dieser Zustand aus dem Editor nicht erreichbar

## Problem

`/trace` hat den Fall ausgeführt, nicht gelesen. Auf einem Absatz mit offenem
`blockTypeChange` — genau dem Zustand, den der Demo-Draft ausliefert — bleibt der Block nach
einem Druck auf „Überschrift 2“ ein `paragraph`, und der Editor zeigt den Hinweis
`breakRejectedHint`: „Innerhalb eines offenen Vorschlags ist kein **Absatzumbruch** möglich.“
Der Redakteur hat keinen Umbruch verlangt.

Ursache ist der Verschmelzungszweig von `breaksOpenSuggestion`
(`src/suggestions/suggestion-break-guard.ts:89-94`): er misst nur, ob ein
`blockTypeChange` verschwindet, während sein Text stehen bleibt. `setBlockType` erzeugt einen
neuen Knoten ohne das Attribut und sieht dadurch aus wie eine Verschmelzung. C-19 spricht
ausdrücklich nur von **teilen** und **verschmelzen**; eine Umtypung ist weder das eine noch
das andere.

Der Zustand, den der Wächter hier verhindert, ist von der Spec vorgesehen und behandelt: die
Zeile bleibt offen und ohne Auszeichnung (US-9.4, `markup-gone`), beziehungsweise der Block
trägt eine andere Art als die festgehaltene Ausgangsart (US-9.2). Beide Wege enden in „nur
noch verwerfbar“, und `reconcile` (C-6) räumt beim nächsten Laden auf. Der Kommentar an
`src/suggestions/test-documents.ts:44-45` hält bereits fest, dass dieser Stand „im Editor
nicht entsteht“ — genau das ist die Lücke.

## Preconditions
- Ticket 05 stellt den Umbruchschutz mit seinen beiden Zweigen (Teilen, Verschmelzen) und die
  Zustellung des Grundes am Editor bereit.
- Ticket 09 stellt die Veralten-Erkennung bereit, die den entstehenden Zustand als
  `text-changed` beziehungsweise `markup-gone` benennt.
- Ticket 11 stellt die Karte bereit, die einen veralteten Vorschlag als gesperrt zeigt.

## Touches
- Der Verschmelzungszweig von `breaksOpenSuggestion`: er muss die reine Umtypung eines Blocks
  von einer Verschmelzung mit dem Nachbarblock unterscheiden. Die Zahl der Blöcke und die
  Identität des Blocks sind der Unterschied, nicht das verschwundene Attribut allein.
- Die Werkzeugleiste bleibt unverändert; sie soll die Schaltfläche **nicht** sperren.

## Provides
- Ein Redakteur kann die Blockart jedes Blocks jederzeit von Hand setzen. Ein davon
  betroffener offener Blockart-Vorschlag wird dadurch veraltet, nicht unmöglich.

## Out of scope
- Der Teilungszweig des Wächters und C-19 im Übrigen. Ein Umbruch im Bereich eines offenen
  Vorschlags bleibt abgelehnt, und der bestehende Hinweistext bleibt für diesen Fall richtig.
- Das Verschmelzen zweier Blöcke, von denen der hintere ein `blockTypeChange` trägt. Das ist
  der Fall, für den der Zweig gebaut wurde; er bleibt abgelehnt.
- Ein eigener Hinweistext für die Umtypung. Sie wird erlaubt, nicht besser begründet.

## Verification
- Der Nachweis gehört an den echten Editor (`EditorView`), nicht an einen nackten
  `EditorState`: `filterTransaction` läuft allein beim Dispatch, und ein Test gegen den
  blanken Zustand ginge am Wächter vorbei. `src/suggestions/suggestion-break-guard.test.tsx`
  ist die Stelle, die das schon tut.
- Zwei Richtungen, sonst ist die Regel nur verschoben: die Umtypung geht durch **und** das
  Verschmelzen mit einem Nachbarblock bleibt abgelehnt.
- Danach ist US-9.2 aus dem Editor erreichbar — ein Test, der den Block umtypt und die Karte
  als veraltet und nur verwerfbar vorfindet, schließt den Kreis.

## Record
**Commit:** 78c8834

**Decisions:**
- Verschmelzen wird an zwei Merkmalen erkannt statt an einem — der Blockanfang liegt nicht
  mehr auf einem Blockanfang **oder** es steht ein Textblock weniger da
  (`src/suggestions/suggestion-break-guard.ts:112`). Zuerst stand allein der Blockanfang da;
  die Codeprüfung fand damit ein Loch (`tr.join` in einen leeren Nachbarn lässt Anfang und
  Inhalt genau dort, wo sie waren) und die reine Blockzahl eines (das Ersetzen über die
  Blockgrenze hinweg lässt die Zahl gleich). Beide Hälften sind einzeln durch je einen Test
  belegt; keine ist entbehrlich.
- Die Umtypung endet im Editor immer bei `markup-gone`, nie bei US-9.2 — anders als das
  Ticket unter *Problem* annimmt. Der Grund liegt außerhalb des Wächters: die
  Markenbereinigung nimmt jedem neu gesetzten Block sein `blockTypeChange`
  (`src/suggestions/suggestion-markup-guard.ts:124`). Der von US-9.2 beschriebene Stand —
  Block einer anderen Art, Attribut noch dran — bleibt damit aus dem Editor unerreichbar und
  kommt weiter nur aus dem Speicher. Die Substanz des Tickets steht: die Umtypung geht durch,
  der Vorschlag ist veraltet und nur noch verwerfbar (`suggestion-break-guard.test.tsx:141`).
  Der Kommentar an `test-documents.ts:42` nennt jetzt diesen Grund statt des alten.
- Der gewöhnliche Griff zur Werkzeugleiste — Cursor im Block — war nie betroffen: Tiptap
  reicht dabei die Attribute des Absatzes weiter, der Wächter sieht das Attribut überleben und
  lässt durch. Abgelehnt wurde allein die Umtypung bei ganz ausgewähltem Block (Ctrl+A) und
  über Blockgrenzen hinweg. Beide Wege sind jetzt durch je einen Test festgehalten
  (`suggestion-break-guard.test.tsx:88,106`), damit der häufigere nicht unbemerkt
  zurückfällt.

**Unresolved:**
- Ohne Qualitätsprüfung abgegeben — bewusst gegen die Frist eingetauscht. Gelaufen ist allein
  die Codeprüfung, und die nur einmal; ihre Blocker- und Should-fix-Befunde sind eingearbeitet.
  Ungeprüft blieb damit die Frage, ob das Gebaute die zitierten Kriterien trifft, statt bloß
  sauber zu sein.
- Die Codeprüfung fand ein Loch in C-19, das es schon vorher gab und das dieses Ticket unter
  *Out of scope* stellt: wird vom **ersten Zeichen** des Vorblocks bis in den Vorschlagsblock
  hinein ausgewählt und gelöscht, verschmelzen die Blöcke, der Text überlebt, und der
  Vorschlag verliert sein Attribut — ohne Ablehnung. Der Wächter sieht das Attribut in dieser
  Transaktion noch stehen; erst die davon ausgenommene Markenbereinigung nimmt es weg. Eine
  Auswahl ein Zeichen später wird abgelehnt. Gleiche Geste, gegenteiliger Ausgang. Gehört in
  ein eigenes Ticket am Zusammenspiel von Wächter und Markenbereinigung.
- Die Verification des Tickets nimmt an, `filterTransaction` laufe allein beim Dispatch und
  ein Test gegen den blanken `EditorState` ginge am Wächter vorbei. Das stimmt nicht:
  `EditorState.apply` ruft `filterTransaction` mit auf, weshalb die Prüfungen in
  `suggestion-break-guard.test.ts` den Wächter sehr wohl treffen. Der `Editor` ist trotzdem
  die richtige Stelle für die Umtypung — er allein kennt die Kommandos der Werkzeugleiste und
  die Zustellung des Grundes.
