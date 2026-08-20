---
id: 17
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Dass Server und Editor dasselbe Schema benutzen, ist nirgends geprüft

## Satisfies

Befund aus `/trace`.

> **C-5** Das Editor-Schema shall aus einer geteilten Extension-Liste in einem Modul ohne
> `'use client'` abgeleitet werden, die Client, Server und Tests gemeinsam importieren.
> _Verifiziert dadurch, dass serverseitiger `reconcile` und Editor dieselbe Liste benutzen._

Die erste Hälfte ist gepinnt: `src/editor/extensions.test.ts:49` liest den eigenen Quelltext
und stellt fest, dass weder `'use client'` noch ein Import aus `@tiptap/react` darin steht;
`src/editor/use-draft.test.tsx:125` vergleicht das Schema des montierten Editors mit
`editorSchema`, und `src/editor/editor-state.test.ts:7` prüft die Identität für den
browserlosen Zustand.

Die **von der Spec benannte** Prüfung fehlt: kein Test sagt etwas über das Schema, das
`reconcile` benutzt. Dass es dasselbe ist, gilt heute allein durch den Import in
`src/drafts/reconcile.ts:7`.

Was das durchlässt: eine zweite Liste, die sich überschneidet, aber nicht deckt — etwa eine
ohne `BulletList` und `ListItem`. Jede Vorlage in `src/drafts/reconcile.test.ts` kommt mit
`paragraph` und `heading` aus, sodass eine solche Abweichung unbemerkt bliebe. Beim Laden
eines Drafts mit einer Aufzählung fiele sie dann darauf: `reconcile` bekommt das Dokument als
JSON und baut es über das Schema wieder auf.

Das Verhalten ist heute richtig. Es ist nur nicht festgehalten.

## Preconditions
- Ticket 01 stellt die geteilte Extension-Liste ohne `'use client'` bereit.
- Ticket 08 stellt `reconcile` und seinen Platz im serverseitigen Ladeweg bereit.

## Touches
- `src/drafts/reconcile.test.ts` oder `src/editor/extensions.test.ts` — eine der beiden Stellen
  bekommt den fehlenden Nachweis. Der Produktionscode ändert sich **nicht**.

## Out of scope
- Jede Änderung an `reconcile` oder an der Extension-Liste.
- Die schon gepinnten Hälften von C-5 (keine Client-Direktive, Editor und browserloser Zustand
  auf demselben Schema).
- Ein Umbau, der das Schema als Argument durchreicht, damit es sich leichter prüfen ließe. Der
  gemeinsame Import **ist** der Mechanismus, den C-5 verlangt; ihn für den Test aufzubrechen
  hieße, die Zusage zu beschädigen, um sie zu belegen.

## Verification
- **RED zuerst, und hier heißt das: das Verhalten absichtlich brechen.** Der Test wird gegen
  Code geschrieben, der schon funktioniert. Also `reconcile` vorübergehend auf eine eigene,
  abweichende Liste stellen, den neuen Test scheitern sehen, dann zurückbauen.
- Die stärkere der beiden Fassungen ist die inhaltliche: ein Draft, dessen Dokument eine
  **Aufzählung** enthält, geht durch `reconcile` und kommt unverändert wieder heraus. Sie
  fängt die abweichende Liste, und sie fängt sie an dem Verhalten, um dessentwillen C-5
  überhaupt dasteht — anders als ein bloßer Identitätsvergleich zweier Schema-Objekte, den ein
  zweiter Import mit denselben Extensions trivial bestünde.
- Eine Aufzählung ist dafür die richtige Vorlage, weil sie heute in keiner
  `reconcile`-Vorlage vorkommt und der Editor sie anbietet.

## Record
**Commit:** de879d6f60bf086b41f6f831260374e26883ab79

**Decisions:**
- Die Vorlage trägt jede Blockart und jede Textmarke des Editors, nicht nur die Aufzählung
  (`src/drafts/reconcile.test.ts:200`). Die Verification nannte die Aufzählung als die
  stärkere der beiden erwogenen Fassungen, nicht als die vollständige; eine zweite Liste
  ohne `Heading`, `Bold` oder `Italic` wäre an der Aufzählung allein vorbeigekommen, und
  die ganze Suite blieb dabei grün. Verworfen: die Abdeckung aus `editorSchema` abzuleiten —
  das schriebe die Extension-Liste im Test ein zweites Mal auf, und `src/editor/extensions.test.ts:14`
  hält den Bestand an Knoten und Marken schon fest.
- Die Vorschlagsmarken (`insertion`, `deletion`, `threadAnchor`, `blockTypeChange`) bleiben aus
  der Vorlage heraus: die übrigen Prüfungen der Datei führen sie ohnehin durch denselben
  Aufbauweg. Kursiv bekam als einzige Marke ohne Baustein eine lokale Hilfe
  (`src/drafts/reconcile.test.ts:196`) statt eines Eintrags in `test-documents.ts` — das hätte
  über die von `Touches` benannten Stellen hinausgereicht.

**Unresolved:**
- Code-Review, Should-fix: `expect(reconciled.doc).toEqual(everything)` sei neben
  `expect(reconciled.changed).toBe(false)` redundant, weil der Abgleich auf dem unveränderten
  Weg dasselbe Objekt zurückgibt. Zutreffend, aber die Dokumentgleichheit ist die Aussage, um
  die es geht; bliebe nur das Flag, prüfte der Test einen Bool statt des Dokuments. Dieselbe
  Paarung steht schon in `src/drafts/reconcile.test.ts:154`.
- Dieses Ticket ist **ohne Quality-Review** gegangen, und die Code-Review lief nur eine Runde
  statt der sonst zweiten über die Korrekturen. Bewusst so entschieden, gegen eine Frist. Die
  eine Runde hat den Blocker gefunden, der die Vorlage von der Aufzählung auf alle Blockarten
  und Marken erweitert hat; diese Erweiterung selbst hat kein Reviewer mehr gesehen — sie ist
  jedoch gegen fünf einzeln hergestellte Abweichungen rot gelaufen.
