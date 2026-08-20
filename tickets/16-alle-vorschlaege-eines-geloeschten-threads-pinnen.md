---
id: 16
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Beim Löschen eines Threads ist nur der erste seiner Vorschläge gepinnt

## Satisfies

Befund aus `/trace`, mechanisch bestätigt.

> **US-5.2** given einen Thread mit offenen Vorschlägen, when ich ihn lösche, then wird
> **jeder davon** verworfen und der festgeschriebene Text ist derselbe wie vorher.

Beide Tests zu diesem Kriterium — `src/threads/delete-thread.test.ts:41` und
`src/editor/use-draft.test.tsx:521` — benutzen einen Thread mit **genau einem** offenen
Vorschlag. Das Wort „jeder“ ist damit nicht geprüft, und die Schleife in
`src/threads/delete-thread.ts:21-28` ist gerade die Stelle, an der die Mehrzahl schiefgehen
kann: sie führt den Zustand zwischen den Verwerfen-Aufrufen weiter (`current =
current.apply(...)`), weil die Positionen sich mit jedem verschieben.

**Der Beweis, dass die Lücke echt ist:** `/trace` hat die Schleife auf
`thread.suggestions.slice(0, 1)` verkürzt — ein Stand, in dem alles ab dem zweiten Vorschlag
unverworfen bleibt. **Alle 584 Tests blieben grün.**

Der Schaden dahinter ist kein kosmetischer. Bleibt eine Einfügung unverworfen, wird ihre Zeile
mit dem Thread gelöscht, ihre Marke bleibt aber im Dokument stehen; `reconcile` (C-6) nimmt
beim nächsten Laden die Auszeichnung fort und **lässt den Text stehen**. Der nie
festgeschriebene Einfügetext wäre damit dauerhaft festgeschrieben — genau das, was der
zweite Halbsatz von US-5.2 ausschließt.

Das Verhalten ist heute richtig. Es ist nur nicht festgehalten.

## Preconditions
- Ticket 07 stellt das Löschen eines Threads bereit, Ticket 08 das Verwerfen und die Schleife
  darüber.
- Ticket 06 stellt `committedText` bereit, an dem der zweite Halbsatz gemessen wird.

## Touches
- `src/threads/delete-thread.test.ts` — der bestehende Test wächst um den Mehrzahlfall, oder
  einer kommt daneben. Der Produktionscode ändert sich **nicht**.

## Out of scope
- Jede Änderung an `deleteThread`. Es tut bereits das Richtige.
- Der Einzahlfall und der Fall der schon entschiedenen Zeile. Beide sind gepinnt.
- Das Löschen des Drafts samt Kaskade (Ticket 03). Anderer Weg, anderes Kriterium.

## Verification
- **RED zuerst, und hier heißt das: das Verhalten absichtlich brechen.** Zuerst die Schleife
  auf den ersten Vorschlag verkürzen, den neuen Test scheitern sehen, dann zurückbauen.
- Der Thread trägt **mindestens zwei** offene Vorschläge verschiedener Art in **einem** Block —
  eine Löschung und eine Einfügung, denn nur die Einfügung deckt den oben beschriebenen
  Schaden auf. Zwei Löschungen allein sähen auch dann richtig aus, wenn die zweite stehen
  bliebe.
- Gemessen wird `committedText` **vor** und **nach** dem Löschen gegeneinander, nicht gegen
  ein hingeschriebenes Literal: ein Literal kann mitwandern, wenn jemand die Vorlage ändert.
- Danach meldet die Invariantenprüfung zu C-4 keinen Verstoß und im Dokument steht keine
  Auszeichnung der gelöschten Vorschläge mehr.

## Record
**Commit:** 016600b

**Decisions:**
- Die Vorlage führt die **Einfügung vorn** und die Löschung dahinter, obwohl die Verification
  den Schaden am zweiten Vorschlag beschreibt und damit die umgekehrte Reihenfolge nahelegt.
  Grund: eine Löschung zu verwerfen entfernt nur eine Marke und verschiebt keine Position —
  in der umgekehrten Reihenfolge ist das Fortführen des Zustands in der Schleife nachweislich
  wirkungslos, und ein Umbau, der beide Entscheidungen gegen den Ausgangsstand fällt, bliebe
  unbemerkt. Die Forderung des Tickets — eine Löschung und eine Einfügung in einem Block —
  ist erfüllt, und der beschriebene Schaden bleibt gepinnt, weil der Test die Auszeichnungen
  selbst prüft und nicht nur den Text: ein zurückgebliebener Vorschlag scheitert in jeder
  Reihenfolge. `delete-thread.test.ts:36-53`
- Die Invariantenprüfung zu C-4 steht in `afterDeleting` und nicht im neuen Test, wie in den
  übrigen Mechanik-Prüfungen (`decide-suggestion.test.ts:32`): hinter jedem Löschen statt
  hinter einem. Am neuen Test allein könnte sie den gesuchten Fehler ohnehin nicht finden —
  eine verwaiste, aber wohlgeformte Einfügemarke ist kein Verstoß gegen C-4.
  `delete-thread.test.ts:55-66`

**Unresolved:**
- `threadWith` schreibt `quotedText: 'Baumpflege'` fest, während der Anker nur „Baum“
  überdeckt — in der neuen Vorlage entspricht der Wortlaut keiner Stelle des Dokuments.
  Vorbestehend, von `deleteThread` nie gelesen und in allen vier Tests geteilt; ihn zu
  richten hieße, die Vorlagen der Einzahlfälle mit anzufassen, ohne dass ein Test davon
  abhinge. `delete-thread.test.ts:21`
- **Ohne Quality Review abgegeben.** Auf Anweisung lief nur der Code Review, und der nur
  einmal ohne zweite Runde — eine bewusste Abwägung gegen eine Frist. Dass das Richtige
  gebaut wurde, ist damit allein durch den RED-Nachweis gegen drei Mutationen belegt
  (`slice(0, 1)`, `slice(1)`, Entscheidungen gegen den Ausgangsstand), nicht durch eine
  zweite Lesung gegen US-5.2.
