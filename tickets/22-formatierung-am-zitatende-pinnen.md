---
id: 22
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Kein Test hält fest, dass der Ersatz die Formatierung des **Zitats** bekommt und nicht die des Textes dahinter

## Satisfies

Befund aus `/trace`.

> Die Mutation `const quotedCharacter = at` in
> `src/suggestions/suggest-change.ts:277` — also: die Formatierung am Zeichen
> **hinter** der Einfügestelle ablesen statt am letzten Zeichen des Zitats —
> überlebt die vollständige Suite. 64 Dateien, 612 Prüfungen, alle grün.

Damit ist die Hälfte der Regel, die Ticket 20 gebaut hat, ungeprüft:

> **US-1 · As a** Redakteur, **I want to** im Editor schreiben und **formatieren**,
> **so that** der Text meiner bleibt.

> **US-8.1** given einen offenen `replace`, when ich übernehme, then verschwindet
> der gelöschte Text, der eingefügte verliert seine Marke, und die Zeile steht
> als `accepted` samt Protokollschnappschuss.

**Das Verhalten steht und ist richtig.** Es fehlt allein der Test, der es hält.

## Problem

`quotedFormattingAt` liest die Formatierung am **letzten Zeichen des Zitats**
(`src/suggestions/suggest-change.ts:277`):

```ts
const quotedCharacter = at > quoted.from ? at - 1 : at
```

Ticket 20 hat diese Wahl im `Record` ausgeschrieben und für gepinnt erklärt
(„gepinnt in `src/suggestions/suggest-change.test.ts:270`"). Gepinnt ist dort
aber nur die **andere** Hälfte: dass die Formatierung vom **Ende** des Zitats
kommt und nicht von seinem Anfang. Dass sie überhaupt aus dem Zitat kommt und
nicht aus dem Text **dahinter**, hält kein Fall fest.

Der Grund ist, dass in jedem der sechs bestehenden Fälle das Zeichen vor der
Einfügestelle und das Zeichen an ihr im **selben** Textknoten liegen — das Zitat
endet nirgends an einer Formatgrenze:

| Test | Ausgangstext | `at-1` und `at` liegen |
|---|---|---|
| `suggest-change.test.ts:227` | `Die `**`Baumpflege kommt`**`.` | beide in der fetten Spanne |
| `:245` | `Die `**`Baumpflege`**` kommt.` | beide in der fetten Spanne |
| `:270` (Formatgrenze) | `Baum`**`pflege kommt`**`.` | beide in der fetten Spanne |
| `:287`, `:306` (vorangestellt) | — | `at == quoted.from`, beide Zweige gleich |
| `:341` (Ankermarke) | — | beide in der fetten Spanne |

Der ungedeckte Fall ist der, in dem das Zitat **am Ende** eines formatierten
Laufs steht und dahinter unformatierter Text folgt. Ausgeführt gegen einen
`EditorState` mit den echten Kommandos:

```
Absatz:    Die **Baumpflege** kommt.
Anweisung: quote „Baumpflege" → replacement „Wässerung"
           (kein gemeinsamer Anfang, kein gemeinsames Ende — die ganze Spanne wechselt)

heute:            "Die "[] | "Wässerung"[bold] | " kommt."[]     ← richtig
mit der Mutation: "Die Wässerung kommt."[]                       ← Fett verloren
```

Das ist genau der Fehler, gegen den Ticket 20 gebaut wurde — nur einen Nachbarfall
weiter, und die Suite bliebe dabei grün. Ein Test dieser Gestalt tötet die Mutation
nachweislich: gegen den heutigen Stand ist er grün, gegen `quotedCharacter = at`
scheitert er mit genau dieser Markenmenge.

## Preconditions
- Ticket 20 stellt `quotedFormattingAt` und die Formatierung des Ersatzes bereit,
  samt der Testbausteine `bold` und `boldItalic` in
  `src/suggestions/test-documents.ts` und dem Helfer `accepted`/`markedPieces` in
  `src/suggestions/suggest-change.test.ts:204` bis `:222`.

## Touches
- `src/suggestions/suggest-change.test.ts`, `describe('Formatierung des ersetzten
  Textes')` — der Block, dem der Fall fehlt.

## Out of scope
- **Jede Änderung an `src/suggestions/suggest-change.ts`.** Die Regel ist richtig
  gewählt und im `Record` von Ticket 20 begründet; hier fehlt nur ihr Nachweis.
  Kommt beim Schreiben des Tests heraus, dass sie **falsch** ist, ist das ein
  Halt mit `Reason: blocked` und keine stille Berichtigung.
- Der vorangestellte Ersatz (`at == quoted.from`). Er ist durch
  `suggest-change.test.ts:287` und `:306` gehalten — die Mutation `at - 1` tötet
  beide.
- Die Formatgrenze **innerhalb** des Zitats. `:270` hält sie.
- Ein zweiter Fall für `boldItalic`, kursiv oder Kombinationen an dieser Stelle.
  Die Menge der Marken ist bei `:323` gepinnt; hier geht es allein darum, **wo**
  gelesen wird.

## Verification
- Der Test läuft über die Kommandos und endet **nach** dem Übernehmen, wie die
  übrigen des Blocks: geprüft wird die Markenmenge der Textknoten im fertigen
  Dokument.
- **RED zuerst heißt hier: das Verhalten absichtlich brechen.** Vor dem Schreiben
  `src/suggestions/suggest-change.ts:277` auf `const quotedCharacter = at` setzen,
  den neuen Test scheitern sehen, die Zeile zurücksetzen, grün sehen. Ein Test,
  der von Anfang an grün gegen funktionierenden Code steht, belegt nichts.
- Die Umkehrprobe gehört dazu: auch `const quotedCharacter = at - 1` muss von
  irgendeinem Test des Blocks getötet werden — sie ist es bereits, und der neue
  Fall darf das nicht verwässern.
- `npm run check` bleibt grün. Kein Produktionscode ist am Ende geändert.

## Record
**Commit:** 0a4ece4
**Decisions:**
- Der Code-Review fand eine **zweite** überlebende Mutation derselben Regel:
  `quotedFormattingAt(state.doc, quoted, change.to)` in
  `src/suggestions/suggest-change.ts:131` auf `quoted.to` gesetzt überlebte die
  ganze Suite und verlöre dabei dieselbe Formatierung. Ein zweiter Fall mit
  abgeschnittenem gemeinsamem Ende ist dazugekommen —
  `src/suggestions/suggest-change.test.ts:329`. Er liegt außerhalb dessen, was
  der Befund wörtlich nennt, aber innerhalb dessen, was das Ticket als seine
  Sache bezeichnet („hier geht es allein darum, **wo** gelesen wird"), und ändert
  keinen Produktionscode. Verworfen wurde, ihn einem Folgeticket zu überlassen:
  derselbe Block, dieselbe Bauform, ein `it`.
- Beide neuen Fälle behaupten die Vorschlagsart nicht (`suggestion.kind`), obwohl
  beide ein `replace` erzeugen. Der Block behauptet sie nur dort, wo sie
  überrascht (`:245`, `:287` — ein `insert`, wo man ein `replace` erwartete);
  geprüft wird hier die Markenmenge. Als Nit des Reviews abgewogen und verworfen.
**Unresolved:**
- Der Ticket-Lauf ist **ohne Quality-Review** abgeschlossen. Der Auftraggeber hat
  ihn ausdrücklich übersprungen und den Code-Review auf **eine** Runde begrenzt —
  ein bewusster Tausch gegen eine Frist. Ungeprüft bleibt damit die Frage, die
  der Quality-Review stellt: ob das Gebaute die zitierten Kriterien wirklich
  erfüllt. Ersatzweise gehalten hat das hier die Mutationsprobe, die das Ticket
  selbst vorschreibt: alle drei Mutationen der Regel werden getötet, keine
  überlebt.
