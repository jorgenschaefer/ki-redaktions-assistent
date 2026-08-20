---
id: 19
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Ein Anker ganz unter einer offenen Einfügung lässt die Karte ohne Wortlaut

## Satisfies

Befund aus `/critique`.

> **US-3.1** given eine Auswahl im Text, when ich sie kommentiere, then entsteht
> ein Thread mit `threadAnchor` über der Auswahl, meiner Nachricht und dem
> verankerten `quotedText`.

> **US-10.3** given einen Thread, when ich seine Karte ansehe, then zeigt sie
> den verankerten Wortlaut, den Verlauf und je Vorschlag dessen Begründung mit
> Übernehmen und Verwerfen.

> **US-6.1** given einen Thread mit mindestens einer Nachricht, when ich „KI
> fragen" drücke, then bekommt das Modell das Zielformat, den Dokumenttext als
> `committedText`, **die markierte Stelle**, die Nachrichten dieses Threads und
> die Nachrichten aller anderen Threads des Drafts.

## Problem

`anchorThread` hält als `quotedText` die Klartextprojektion über die Auswahl fest
(`src/threads/anchor-thread.ts:38`). Die Projektion überspringt jede offene
Einfügung. Liegt die Auswahl **ganz** unter einer, bleibt `''` übrig — und mit ihm
eine Karte ohne Kopf.

Ausgeführt an einem `EditorState` mit denselben Kommandos, die die Oberfläche ruft:

```
Absatz „Die Baumpflege kommt." → ganzer Absatz kommentiert
→ applyAiAnswer: „Baumpflege kommt" → „Baumpflege kommt zügig"
→ im Dokument steht jetzt „ zügig" mit insertion-Marke
→ genau diese Stelle auswählen und kommentieren:
   quotedText                       = ""
   committedText(markierte Stelle)  = ""
```

Was daran hängt:

- **Die Karte verliert ihren zugänglichen Namen.** `thread-card.tsx:61` setzt
  `aria-label={thread.quotedText}`; ein leeres `aria-label` wird ignoriert, und das
  `<article>` steht ohne Namen in der Seitenleiste. Das `<blockquote>` darüber
  (`thread-card.tsx:66`) bleibt leer. US-10.3 ist für diesen Thread nicht erfüllt.
- **„KI fragen" ist für diesen Thread garantiert folgenlos.** Der Server baut
  `markedPlaceText` aus derselben Projektion (`src/ai/ask-ai.ts:79`), also aus dem
  leeren Text; jedes zurückkommende Zitat scheitert an `quote-not-found`
  (`suggest-change.ts:94`). Der Aufruf kostet Zeit und Geld und hinterlässt eine
  Nachricht, die nur Absagen aufzählt. Die Karte sperrt ihn nicht — sie kennt nur
  „Anker verloren" (US-6.8), und der Anker steht ja.

**Der Zustand ist erreichbar, seit Ticket 10 die KI verdrahtet hat**, und schon mit
dem mitgelieferten Demo-Draft: er bringt eine offene Einfügung mit, die sich
auswählen und kommentieren lässt. Ticket 07 hat den Fall benannt und mit dem
Argument zurückgestellt, „heute ruft nichts in der Oberfläche `suggestChange` auf";
es hat ihn an „Ticket 10 oder 11" abgegeben, und dort hat ihn niemand aufgenommen.

## Preconditions
- Ticket 07 stellt `anchorThread`, den verankerten Wortlaut und die Karte bereit.
- Ticket 10 stellt den Weg bereit, auf dem offene Einfügungen im Dokument entstehen.
- Ticket 11 stellt die Karte in ihrer heutigen Gestalt bereit.

## Touches
- Das Verankern (`src/threads/anchor-thread.ts`) oder die Stelle, an der die
  Oberfläche es ruft (`src/editor/use-draft.ts` `commentOnSelection`,
  `src/editor/editor-toolbar.tsx`) — je nachdem, welcher der beiden Wege unten
  gewählt wird.
- Die Karte, falls sie einen Ersatznamen tragen soll.

## Zwei zulässige Wege, einer ist zu wählen

Die Spec schweigt dazu, was ein Anker ohne festgeschriebenen Text bedeuten soll.
Beide Wege sind mit ihr vereinbar; welcher genommen wurde und warum, gehört in den
`Record`.

1. **Die Auswahl ablehnen.** Eine Auswahl ohne festgeschriebenen Text hat keine
   Stelle, über die sich reden ließe — dieselbe Aussage, die US-3.2 für die leere
   Auswahl trifft. „Kommentieren" wäre dann für sie nicht verfügbar und nennte den
   Grund. Das hält `committedText` als einzige Textquelle unangetastet.
2. **Die Karte anders beschriften.** Der Thread entsteht, trägt aber statt des
   leeren Wortlauts einen Namen, den die Karte selbst stellt. Dann muss zusätzlich
   entschieden werden, was „KI fragen" an dieser Karte tut — ein Aufruf gegen eine
   leere markierte Stelle darf nicht als gewöhnlicher Weg stehen bleiben.

Nicht zulässig ist, `quotedText` aus dem **rohen** Dokumenttext zu nehmen: der
Thread trüge dann ein Zitat, das im festgeschriebenen Text nie stand, und die
Begründung in `anchor-thread.ts:20` bis `:23` wäre hinfällig.

## Out of scope
- Der Anker, der **teilweise** unter einer offenen Einfügung liegt. Sein Wortlaut
  lässt den eingefügten Teil aus, und das ist die gewollte Regel.
- Der Thread, der seinen Anker **verloren** hat. Das ist US-10.4 und steht.
- Eine Längenobergrenze für `quotedText` (Ticket 07, `Unresolved`).
- Jede Änderung an der Klartextprojektion selbst.

## Verification
- Ein Test, der den Weg **über die Kommandos** geht, nicht über von Hand gebautes
  Dokument-JSON: Vorschlag anlegen, die eingefügte Stelle auswählen, kommentieren.
  Ein handgeschriebener Zustand belegte nicht, dass der Fall aus der Anwendung
  heraus entsteht.
- Ein DOM-Test, der der Karte ihren zugänglichen Namen abverlangt — die leere
  Zeichenkette ist genau das, was heute durchgeht.

## Record

**Commit:** 3f16289

**Decisions:**
- Von den zwei zulässigen Wegen ist **Weg 1** genommen: eine Auswahl ohne
  festgeschriebenen Text lässt sich nicht kommentieren
  (`src/threads/anchor-thread.ts:28`). Er hält den festgeschriebenen Text als
  einzige Textquelle unangetastet und trifft dieselbe Aussage wie US-3.2 für die
  leere Auswahl. Weg 2 verworfen: er verlangte zusätzlich eine Entscheidung
  darüber, was „KI fragen" an einer Karte täte, deren markierte Stelle kein
  Zeichen hält — und ließe einen Thread entstehen, der nie sinnvoll gefragt
  werden kann.
- Gemessen wird **ohne Leerraum** (`src/threads/anchor-thread.ts:53`). Die
  Projektion setzt an jede Blockgrenze einen Zeilenumbruch, also ist der
  festgeschriebene Text jeder blockübergreifenden Auswahl nicht leer. Ohne diese
  Entscheidung trüge eine Auswahl, die außer der Grenze nichts Festgeschriebenes
  deckt, einen Wortlaut aus einem bloßen Umbruch — und „Alles markieren" im
  leeren Draft legte einen Thread an, der von seinem ersten Augenblick an keinen
  Anker hat. Die Spec sagt zum Leerraum nichts.
- Die bisherige Sperre gegen die **leere Spanne** geht in der neuen Regel auf
  (`src/threads/anchor-thread.ts:28`); ihre eigene Fehlermeldung entfällt.
  Verworfen, beide Gründe getrennt zu melden: es ist eine Regel, und zwei Sätze
  dafür wichen mit der Zeit voneinander ab.
- Den **Grund** nennt die Leiste nur der nicht-leeren Auswahl
  (`src/editor/editor-toolbar.tsx:63`). Bei der leeren sagt die stille
  Schaltfläche schon alles; bei dieser sieht der Redakteur sehr wohl etwas
  markiert vor sich, und ohne den Satz bliebe die Sperre unerklärlich. Der Satz
  nennt, **was** fehlt, und nicht warum: vorgeschlagener Text ist der eine
  Grund, der leere Absatz der andere, und eine Ansage über Vorschläge wäre an
  ihm falsch.

**Unresolved:**
- **Ohne Qualitätsreview abgegeben.** Ausdrücklich so beauftragt — ein bewusster
  Tausch gegen die Abgabefrist. Das Code-Review lief einmal, ohne zweite Runde.
- Das Code-Review verlangte den in `Verification` genannten DOM-Test am
  zugänglichen Namen der Karte. Zurückgewiesen: `thread-card.test.tsx:149`
  fordert ihn bereits (`getByRole('article', { name: 'Baumpflege' })`), und unter
  Weg 1 kann kein Thread mit leerem Wortlaut mehr entstehen. Ein Ersatzname an
  der Karte wäre Weg 2 und damit die Entscheidung, die dieser Ticketlauf gerade
  nicht getroffen hat.
- Das Code-Review wollte `commentOnSelection` (`src/editor/use-draft.ts`) gegen
  den jetzt größeren Kreis abgelehnter Auswahlen absichern. Zurückgewiesen: der
  Dialog öffnet nur bei freigegebener Schaltfläche und ist modal, die Auswahl
  ändert sich bis zum Absenden nicht — und laut zu scheitern ist hier die
  eingeführte Haltung, die schon für die leere Auswahl galt.
- Das Code-Review verglich `CommentAvailability` mit `AskAiState`, das in einem
  eigenen Modul steht und im Hook entsteht. Die Aufzählung steht jetzt für sich
  statt aus der Hinweistabelle abgeleitet; in den Hook gehoben wurde sie nicht:
  `useDraft` rendert bei einer Transaktion, die allein die Auswahl bewegt, nicht
  neu, und die Sperre hinge dann der Auswahl hinterher.
- Der Hinweis erscheint, sobald eine Auswahl ganz unter einer Einfügung liegt —
  während des Ziehens also mitten in der Bewegung, und die Lesespalte rückt um
  seine Zeile nach unten. Dasselbe tut der bestehende Streifen des
  Umbruchschutzes (`src/editor/draft-editor.tsx:22`); eine eigene Antwort darauf
  wäre eine Gestaltungsfrage über dieses Ticket hinaus.
