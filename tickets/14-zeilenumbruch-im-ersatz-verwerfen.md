---
id: 14
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Eine Änderungsanweisung mit Zeilenumbruch im Ersatz verwerfen

## Satisfies
- **C-8** — die Klartextprojektion behandelt Blockgrenzen als Trenner: `n` Textblöcke ergeben
  `n−1` Zeilenumbrüche. Heute kann ein Block beliebig viele tragen
- **C-18** — ein Vorschlag ändert Text ausschließlich innerhalb **eines** Textblocks
- **US-6.4** — eine nicht verwertbare Anweisung wird einzeln verworfen, der Thread sagt welche
  und warum, die übrigen entstehen normal

## Problem

`/trace` hat den Fall ausgeführt. `aiAnswerSchema` nimmt `replacement` als beliebigen String
(`src/ai/ai-answer.ts:30`), und die Regeln an das Modell verbieten den Zeilenumbruch nur im
`quote` (`src/ai/ai-context.ts:41`). Eine Anweisung mit `\n` im Ersatz wird angenommen:

```
suggestChange(…, { type: 'text', quote: 'liefern',
                   replacement: 'liefern.\n\nDas ist ein zweiter Absatz.' })
→ ok, kind = insert, Invariantenprüfung schweigt, doc.childCount = 1
→ committedText = "Parkbetreiber muessen liefern.\n\nDas ist ein zweiter Absatz."
```

Ein Textblock, zwei Umbrüche. Die Zusage aus C-8 — ein Umbruch in der Projektion **ist** eine
Blockgrenze — gilt danach nicht mehr, und zwar dauerhaft: nach dem Übernehmen stehen die
Zeichen im festgeschriebenen Text.

Was daran hängt: das Modell sieht in US-6.1 genau diese Projektion und kann einen
eingeschleusten Umbruch nicht von einer Absatzgrenze unterscheiden. Die Regel, die es
befolgen soll — „`quote` darf keinen Zeilenumbruch enthalten: eine Änderung liegt in genau
einem Absatz“ — wird für diese Stelle falsch: ein Zitat über den eingeschleusten Umbruch
liegt sehr wohl in einem Absatz, wird angenommen und lässt sich übernehmen (ausgeführt und
bestätigt). Die Invariantenprüfung zu C-4 sieht davon nichts; sie zählt Blöcke, und es ist
nur einer.

Dass der Redakteur an derselben Stelle keinen Umbruch setzen darf (C-19), die KI ihn aber
einschleusen kann, ist die Asymmetrie, die den Fehler sichtbar macht.

## Preconditions
- Ticket 06 stellt `suggestChange` mit seinen benannten Ablehnungsgründen und die
  Klartextprojektion bereit.
- Ticket 10 stellt `applyAiAnswer` bereit, das jeden Ablehnungsgrund in einen Satz an den
  Thread übersetzt, und die Prüfung der Modellantwort am Rand.

## Touches
- Die Prüfung der Anweisung — entweder am Rand in `aiAnswerSchema` oder im Kommando. **Im
  Kommando ist der Ort**, an dem die Regel gelten muss: `suggestChange` ist die Stelle, die
  jede Vorschlagsquelle durchläuft, und das Schema deckt nur die eine Quelle Modell ab. Der
  Seed ruft dasselbe Kommando (US-11.4).
- Die Zuordnung der Ablehnungsgründe zu ihren Sätzen in `applyAiAnswer`, die um den neuen Fall
  wächst. Der Compiler erzwingt sie bereits.
- Die Regeln an das Modell in `aiInstructions`: was das Kommando erzwingt, soll das Modell
  vorher wissen, sonst ist der Aufruf umsonst.

## Provides
- `committedText` trägt einen Zeilenumbruch dann und nur dann, wenn dort eine Blockgrenze
  liegt. Spätere Zitatauflösung und Veralten-Erkennung dürfen sich darauf verlassen.

## Out of scope
- Ein Vorschlag über mehrere Absätze, in welcher Form auch immer. Er ist Non-goal, und C-18
  hält die Begründung fest; hier wird die Lücke geschlossen, nicht die Entscheidung neu
  aufgerollt.
- Das nachträgliche Säubern schon gespeicherter Dokumente. Es gibt keine — der Demo-Draft
  enthält keinen Umbruch im Ersatz, und ein Migrationsweg für einen Zustand, den es nirgends
  gibt, ist Aufwand ohne Anlass.
- Andere Steuerzeichen. Der Umbruch ist der, der C-8 bricht.

## Verification
- Ein eigener Ablehnungsgrund, nicht `quote-not-found` mitbenutzt: US-6.4 verlangt, dass der
  Thread sagt **warum**, und „Zitat nicht gefunden“ wäre für diesen Fall unwahr.
- Der Nachweis gehört an `suggestChange` gegen einen nackten `EditorState` — die Spec zählt
  US-7 ausdrücklich zu dem, was ohne Browser und ohne Modellaufruf prüfbar ist.
- Ein zweiter Test an `applyAiAnswer`, der zeigt, dass die Geschwister der verworfenen
  Anweisung normal entstehen (US-6.4).

## Record

Commit: `5ed1059`

### Entscheidungen

- `src/suggestions/suggest-change.ts:87` — die Prüfung steht **vor** dem Auflösen des Zitats
  und nicht in `suggestTextChange`. Ein Umbruch im Ersatz macht die Anweisung unabhängig von
  jedem Dokument unbrauchbar; stünde die Prüfung hinter der Zitatauflösung, hinge der Grund,
  den der Thread nennt, am Dokument. Verworfen wurde die späte Stelle deshalb, obwohl sie die
  Prüfung ohne die Typunterscheidung `type === 'text'` auskommen ließe.
- `src/ai/apply-ai-answer.ts:115` — der Satz im Thread lautet „würde einen neuen Absatz
  einfügen“ und nicht „der Ersatz enthält einen Zeilenumbruch“. Jeder andere Grund hat das
  Zitat zum Subjekt, und „Ersatz“ ist ein Wort aus dem Code, das dem Redakteur nirgends in der
  Oberfläche begegnet.
- `src/suggestions/suggest-change.test.ts:311` — der Nachweis am Kommando führt einen
  **einzelnen** Umbruch. Der Fall aus dem Ticket (zwei Umbrüche) steht am Weg über
  `applyAiAnswer`; die abgeschwächte Fassung `includes('\n\n')` bliebe sonst grün.

### Unresolved

- Ein alleinstehendes `\r` (ebenso U+2028, U+2029, U+0085) kommt weiterhin durch. Es bricht
  C-8 nicht — die Klartextprojektion trennt allein mit `\n` —, und andere Steuerzeichen sind
  ausdrücklich `Out of scope`. Die Stelle wäre `/[\r\n]/` und kostete nichts, falls das
  jemand doch decken will.
- Die Regeln an das Modell in `aiInstructions` sind durch keinen Test festgehalten — die neue
  Zeile erbt das von den bestehenden. Was das Kommando erzwingt und was das Modell zu lesen
  bekommt, kann darum auseinanderlaufen, ohne dass die Suite es merkt.
- Das Ticket lief **ohne Quality-Review**: auf Ansage wurde allein die Code-Review gefahren,
  und die nur eine Runde. Eine bewusste Abwägung gegen eine Frist, hier festgehalten, weil
  niemand sonst sieht, dass diese Prüfung fehlt.
