---
id: 20
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Ein übernommener Vorschlag zerreißt die Formatierung des ersetzten Textes

## Satisfies

Befund aus `/critique`.

> **US-1 · As a** Redakteur, **I want to** im Editor schreiben und **formatieren**,
> **so that** der Text meiner bleibt.

> **US-8.1** given einen offenen `replace`, when ich übernehme, then verschwindet
> der gelöschte Text, der eingefügte verliert seine Marke, und die Zeile steht
> als `accepted` samt Protokollschnappschuss.

> **US-7.1** given `{ type: "text", quote, replacement }`, when Anweisung und
> Ersatz einen gemeinsamen Anfang oder ein gemeinsames Ende haben, then werden
> diese abgeschnitten, bevor Marken gesetzt werden.

## Problem

`markInsertion` baut den vorgeschlagenen Text mit **genau einer** Marke — der
`insertion`-Marke — und ohne jede Formatierung des Textes, den er ersetzt
(`src/suggestions/suggest-change.ts:243` bis `:244`):

```ts
const marked = schema.text(insertion, [schema.marks.insertion.create({ suggestionId })])
```

Liegt das Zitat in fett oder kursiv ausgezeichnetem Text, kommt der Ersatz
unformatiert daneben zu stehen. Zusammen mit dem Abschneiden aus US-7.1 zerfällt
das Wort dabei in zwei verschieden formatierte Hälften. Ausgeführt gegen einen
`EditorState` mit den echten Kommandos:

```
Absatz:  Die **Baumpflege kommt**.
Anweisung: quote „kommt" → replacement „läuft"
  → gemeinsames Ende „t" wird abgeschnitten, ausgezeichnet wird nur „komm" → „läuf"
Nach dem Übernehmen stehen im Dokument:
  "Die "[] | "Baumpflege "[bold] | "läuf"[] | "t"[bold] | "."[]
```

Aus **Baumpflege kommt** wird **Baumpflege** läuf**t** — ein halb fettes Wort, das
niemand so geschrieben hat. Dasselbe gilt für kursiv und für jede Kombination.

Sichtbar ist es schon **vor** dem Übernehmen: der Diff im Fließtext zeigt die
vorgeschlagene Einfügung unformatiert neben dem fetten Text, den sie ersetzen soll,
und suggeriert damit eine Formatänderung, die kein Vorschlag ausdrückt — die KI
schlägt Text vor, keine Auszeichnung.

Der Editor bietet Fett und Kursiv ausdrücklich an (`src/editor/editor-toolbar.tsx:26`
bis `:37`), und US-1 verspricht, dass der Text des Redakteurs seiner bleibt. Das
Übernehmen eines Vorschlags ist heute der einzige Weg, auf dem seine Formatierung
ohne sein Zutun zerfällt.

## Preconditions
- Ticket 06 stellt `suggestChange` bereit, samt dem Abschneiden gemeinsamer Enden
  und dem Setzen der Marken.
- Ticket 08 stellt `acceptSuggestion` bereit, das der Einfügung ihre Marke nimmt
  und den gelöschten Text entfernt.

## Touches
- Das Setzen der Einfügemarke in `src/suggestions/suggest-change.ts` — die eine
  Stelle, an der vorgeschlagener Text ins Dokument kommt. Der eingefügte Text soll
  die Formatierung tragen, die an seiner Stelle gilt; die Auszeichnungen des
  Moduls (`insertion`, `deletion`, `threadAnchor`, `blockTypeChange`) gehören nicht
  dazu.
- Die Testbausteine in `src/suggestions/test-documents.ts`, falls für den Nachweis
  ein formatierter Ausgangstext fehlt — `bold` steht dort bereits.

## Out of scope
- **Formatierung vorzuschlagen.** Die Antwortform des Modells kennt Text und
  Blockart, keine Zeichenauszeichnung; daran ändert dieses Ticket nichts. Es geht
  allein darum, die bestehende Formatierung nicht zu verlieren.
- Die Darstellung des Diffs auf der Karte (`suggestion-entry.tsx`). Dort steht der
  Protokollschnappschuss als Klartext, und das bleibt so.
- Der Fall, dass das Zitat **über eine Formatgrenze hinweg** reicht und die beiden
  Hälften verschieden ausgezeichnet sind. Eine Regel dafür ist zu wählen und im
  `Record` festzuhalten; sie soll die einfachste sein, die keine Formatierung
  erfindet.
- Jede Änderung an `withoutCommonEnds`. Das Abschneiden ist richtig und von US-7.1
  verlangt; es macht den Fehler nur sichtbarer.

## Verification
- Der Nachweis läuft über die Kommandos und endet **nach** dem Übernehmen: geprüft
  wird die Markenmenge der Textknoten im fertigen Dokument, nicht der Zustand des
  offenen Vorschlags. Ein Test, der nur den offenen Stand ansieht, ginge an dem
  vorbei, was der Redakteur behält.
- Ein Fall mit abgeschnittenem gemeinsamem Ende gehört dazu — er ist der, der die
  zerrissene Formatierung erzeugt.
- Die Invariantenprüfung zu C-4 muss nach dem Anlegen still bleiben: der eingefügte
  Text trägt danach mehr als eine Marke, und kein Zeichen darf `insertion` und
  `deletion` zugleich tragen.

## Record

**Commit:** 57c0fe6

**Decisions:**
- Die Formatierung des Ersatzes wird **am Zitat** abgelesen und nicht an der
  Einfügestelle (`src/suggestions/suggest-change.ts:276`). Der erste Bau nahm
  ProseMirrors Tippsemantik (`ResolvedPos.marks()`), also die Marken des Zeichens
  **vor** der Stelle. Für einen `replace` ist das dasselbe, für eine reine
  Einfügung am Zitatanfang nicht: dort liegt vor der Stelle Text, den die Änderung
  nicht anfasst. Verworfen, weil es in beide Richtungen falsch lag — ein Ersatz
  vor einem fetten Zitat blieb unformatiert (der Fehler dieses Tickets,
  ungefixt), und ein Ersatz vor einem unformatierten Zitat unmittelbar hinter
  fettem Text wurde fett, also erfundene Formatierung, wo vorher keine war.
  Abgelesen wird deshalb am Zitatzeichen vor der Stelle, und wenn der Ersatz dem
  Zitat vorangeht, an dessen erstem Zeichen.
- **Die Regel für ein Zitat über eine Formatgrenze hinweg** (im Ticket als zu
  wählen ausgewiesen): es gewinnt die Formatierung **am Ende des Zitats**
  (`src/suggestions/suggest-change.ts:269`, gepinnt in
  `src/suggestions/suggest-change.test.ts:270`). Sie ist keine eigene Regel,
  sondern fällt aus der allgemeinen ab — dort steht der Ersatz. Verworfen: „die
  Formatierung des ersten Zitatzeichens“, weil sie einen zweiten Fall für die
  reine Einfügung bräuchte, die keinen gelöschten Text hat; und „gar keine
  Formatierung, wenn das Zitat gemischt ist“, weil das den Kernfall dieses
  Tickets weiter zerrisse. Erfunden wird in keinem Fall etwas: die Auszeichnung
  stand schon im Zitat.
- Die Auszeichnungen des Moduls werden **namentlich** über `markupMarkNames`
  herausgefiltert (`src/suggestions/suggest-change.ts:278`) und nicht ProseMirrors
  `inclusive: false` überlassen. Tragend ist davon allein die **Ankermarke**: ein
  Vorschlag entsteht immer in der markierten Stelle eines Threads, und ohne den
  Filter erbte jeder Ersatz sie. Dass der Anker dadurch ein Loch bekommt, ist
  unschädlich — die markierte Stelle reicht von der ersten bis zur letzten
  Ankermarke, und Löcher entstehen im Regelbetrieb ohnehin, sobald jemand in einen
  Anker hineintippt.
- Der Nachweis läuft in `suggest-change.test.ts` und nicht in
  `decide-suggestion.test.ts`, obwohl er über das Übernehmen führt
  (`src/suggestions/suggest-change.test.ts:230`): gesetzt wird die Formatierung
  beim Anlegen, das Übernehmen liest sie nur ab.

**Unresolved:**
- Ein **vorangestellter Ersatz übernimmt die Formatierung des Zitats** auch dort,
  wo ein Redakteur sie vielleicht nicht wollte: schlägt das Modell zu einem fetten
  `Baumpflege` den Ersatz `Die Baumpflege` vor, wird `Der ` mit fett. Bewusst so
  gelassen — die Anweisung sagt nichts über Auszeichnung, und aus dem Text
  unterscheiden lässt sich „Tippfehler am Wortanfang“ nicht von „Wort davor
  gesetzt“. Jede Sonderregel dafür wäre geraten; getippt entstünde an derselben
  Stelle dasselbe.
- `anchored` steht jetzt in `src/suggestions/test-documents.ts:25`, die
  gleichnamigen lokalen Helfer in `src/threads/marked-place.test.ts:8` und
  `src/suggestions/suggestion-range.test.ts:15` bleiben stehen. Sie nehmen eine
  Zeichenkette statt eines Knotens; sie umzustellen hieße, an Testdateien zweier
  Module zu rühren, die dieses Ticket nicht anfasst.
- **Dieses Ticket ist ohne Quality Review geliefert** — ausdrücklich abgewählt,
  eine Abwägung gegen eine Frist. Der Code Review lief einmal und ohne zweite
  Runde; seine Befunde sind alle behoben, aber die Prüfung, ob das **Richtige**
  gebaut wurde, hat nur die Testabdeckung gegen die zitierten Kriterien geleistet.
