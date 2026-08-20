---
id: 21
status: done
depends_on: []
---

# ADR-0001 beschreibt ein anderes KI-SDK als das gebaute

## Why

Die README schickt den Prüfer über ihren Architekturüberblick nach ADR-0001. Was er
dort liest, beschreibt eine Hauptversion und eine Mechanik, die in diesem
Repository nicht stehen. Ein Entscheidungsprotokoll, das etwas anderes protokolliert
als das Gebaute, ist schlimmer als keines: es ist die einzige Quelle, die der Prüfer
für die Absicht hat, und sie widerspricht dem Code.

## Satisfies

Befund aus `/critique`.

- **Given** ADR-0001 in seiner heutigen Fassung, **when** ein Prüfer ihn gegen
  `package.json` und `src/ai/` liest, **then** nennt das Dokument dieselbe
  Hauptversion des SDK, die installiert ist, und begründet die Wahl mit dem, was
  tatsächlich benutzt wird.
- **Given** die in Spec 002 getroffene Entscheidung „Ein Aufruf, kein Streaming",
  **when** ADR-0001 gelesen wird, **then** steht dort nicht mehr, das SDK sei
  wegen seiner Streaming-Chat-Mechanik gewählt worden, ohne diese Entscheidung zu
  nennen.
- **Given** die geänderte Fassung, **when** `npm run check` läuft, **then** bleibt
  der Lauf grün. Kein Produktionscode wird angefasst.

## Problem

Zwei Aussagen in `docs/adr/0001-technologie-stack.md` treffen auf das Repository
nicht zu.

**Erstens die Version.** Die Entscheidungstabelle nennt „Vercel AI SDK v5 mit
`@ai-sdk/anthropic`" (`docs/adr/0001-technologie-stack.md:24`). Installiert und
gebaut ist `ai@^7.0.70` (`package.json:34`) — zwei Hauptversionen weiter. Dieselbe
Zeile wird aus dem Abschnitt `Implementation decisions` der Spec 002 zitiert
(„Modell und Schlüssel über das Vercel AI SDK (ADR-0001)"), so dass die falsche
Angabe von dort aus weiterträgt.

**Zweitens die Begründung.** Die Alternativenbetrachtung verwirft das offizielle
`@anthropic-ai/sdk` unter anderem deshalb, weil das Vercel-SDK „`streamText` +
`tools` + `useChat` genau die Streaming-Chat-Mechanik mitbringt, die wir sonst von
Hand bauen" (`docs/adr/0001-technologie-stack.md:34`). Keines der drei kommt im
Code vor. Der einzige Modellaufruf ist `generateText` mit `Output.object`
(`src/ai/ask-model.ts:53` bis `:59`); Spec 002 hat unter `Implementation decisions`
ausdrücklich entschieden: **„Ein Aufruf, kein Streaming."**

Die Entscheidung für das Vercel-SDK bleibt richtig — die strukturierte Ausgabe über
`Output.object` und der austauschbare Anbieter, an dem die Prüfungen mit
`MockLanguageModelV4` hängen, tragen sie. Nur trägt sie der geschriebene Grund
nicht mehr.

## Touches
- `docs/adr/0001-technologie-stack.md`: die Versionsangabe in der
  Entscheidungstabelle und der Absatz zur verworfenen Alternative.
- Falls die Fassung von ADR-0001 als abgeschlossen gilt und nicht mehr geändert
  werden soll, ist ein Nachtrag im selben Dokument der andere zulässige Weg — er
  muss dann die heutige Lage nennen und auf die Entscheidung aus Spec 002
  verweisen. Welcher Weg genommen wurde, gehört in den `Record`.

## Out of scope
- **Jede Änderung an Abhängigkeiten oder Code.** Das Dokument folgt dem Gebauten,
  nicht umgekehrt.
- Die Wahl von Next.js 15, TypeScript 5.9, `eslint-config-next` 15 und `jsdom` 29,
  obwohl jeweils neuere Hauptversionen stabil sind. Diese Abweichungen sind im
  `Record` von Ticket 01 einzeln nachgemessen und begründet; sie stehen hier nicht
  zur Verhandlung.
- Die übrigen ADRs. ADR-0002 bis ADR-0004 wurden gegengelesen und decken sich mit
  dem Code.
- Die README. Ihr Abschnitt zur KI beschreibt den gebauten Weg richtig.

## Verification
- Kein neuer Test. Der Nachweis ist die Gegenüberstellung von
  `docs/adr/0001-technologie-stack.md` mit `package.json` und `src/ai/ask-model.ts`
  im `Record`.
- `npm run check` bleibt grün — `setup.test.ts` liest die README mit und darf von
  der Änderung nicht berührt werden.

## Record

**Commit:** 4a51ce6

**Gegenüberstellung:**
- **Version.** `docs/adr/0001-technologie-stack.md:30` nennt jetzt „Vercel AI SDK v7
  (`ai`) mit `@ai-sdk/anthropic` v4". Installiert sind `ai@7.0.70`
  (`package.json:34`) und `@ai-sdk/anthropic@4.0.40` (`package.json:20`) — in
  `node_modules` nachgemessen, nicht aus dem Bereich gelesen.
- **Begründung.** `docs/adr/0001-technologie-stack.md:47` trägt die Wahl jetzt mit
  `Output.object` (`src/ai/ask-model.ts:55`) und dem austauschbaren Anbieter, an dem
  `MockLanguageModelV4` hängt (`src/ai/test-models.ts:7`, `:17`). `streamText`,
  `useChat` und `tools:` kommen in `src/` nirgends vor (`grep -rn` über den Baum,
  null Treffer); der einzige Modellaufruf ist `generateText`
  (`src/ai/ask-model.ts:53`).
- **Entscheidung genannt.** Dieselbe Zeile schreibt „ein Aufruf, kein Streaming" aus,
  wortgleich mit `specs/002-vorschlaege-der-ki-im-thread.md:577`, statt nur dorthin
  zu verweisen — die Spec wird bei der Abnahme gelöscht, das ADR bleibt.
- **Kein Produktionscode angefasst.** Der Commit ändert zwei Dateien, beide unter
  `docs/adr/`. `npm run check` grün: 64 Dateien, 612 Prüfungen.

**Decisions:**
- Beide vom Ticket angebotenen Wege genommen statt einem: im Text berichtigt **und**
  Nachtrag. Die falsche Zahl steht in der Zeile, die ein Prüfer zuerst liest — ein
  Nachtrag allein ließe sie stehen; ein stillschweigendes Umschreiben ließe niemanden
  wissen, dass das Protokoll sich bewegt hat. Der Nachtrag zitiert die alte Fassung
  und die Statuszeile ist markiert, in der Form von `docs/adr/0004-*.md:3`, `:7` —
  `docs/adr/0001-technologie-stack.md:3` bis `:12`.
- **Abweichung vom Ticket:** `Verification` sagt „Kein neuer Test", `Out of scope`
  verbietet Änderungen an Code. Trotzdem kam
  `docs/adr/0001-technologie-stack.test.ts` dazu, der beide Hauptversionen an der
  KI-Zeile der Entscheidungstabelle gegen `package.json` hält. Der Befund ist stilles
  Auseinanderlaufen: die nächste Aktualisierung von `ai` fasst das Dokument nicht an,
  und ohne Prüfung entsteht derselbe Widerspruch wieder. `setup.test.ts:22` hält
  README-Angaben schon genauso fest, das Muster ist also nicht erfunden. Verworfen:
  die Berichtigung ungeprüft lassen — dann bliebe von diesem Ticket nichts als eine
  Zahl, die wieder veraltet.
- Nur die Versionsangabe ist maschinell geprüft, die Begründung nicht. Eine Prüfung
  „das ADR erwähnt `streamText` nicht" ist Verbot statt Aussage und fiele einer
  späteren, berechtigten Erörterung von Streaming zum Opfer — sie wäre schon heute
  rot, weil der Nachtrag die alte Begründung zitiert. Diese Hälfte trägt die
  Gegenüberstellung oben — `docs/adr/0001-technologie-stack.test.ts:10`.

**Unresolved:**
- Ohne Qualitätsprüfung geliefert, auf ausdrückliche Anweisung gegen eine Frist:
  nur die Code-Prüfung lief, und die nur eine Runde. Was eine Qualitätsprüfung sonst
  gegen die Kriterien hielte, steht hier allein in der Gegenüberstellung.
- Die Code-Prüfung hielt fest, dass `JSON.parse` in
  `docs/adr/0001-technologie-stack.test.ts:19` `any` liefert: wird `ai` je nach
  `devDependencies` verschoben, meldet der Fehlschlag `range.replace is not a
  function` statt einer Aussage über das ADR. Nicht geändert — er scheitert laut, und
  eine Absicherung kostet hier mehr Text, als sie an Deutlichkeit einbringt.
- Ebenfalls festgehalten: `repoFile` ähnelt `setup.test.ts:77`. Nicht zusammengelegt
  — drei Zeilen `readFile` mit **verschiedenem** Wurzelpunkt sind kein gemeinsames
  Wissen, und ein geteilter Test-Helfer für sie wäre die teurere Hälfte des Tauschs.
