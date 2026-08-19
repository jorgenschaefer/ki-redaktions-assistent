---
id: 10
status: done
depends_on: [08]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Die KI in einem Thread um Änderungen bitten

## Satisfies
- **US-6.1** — das Modell bekommt Zielformat, `committedText`, die markierte Stelle, die Nachrichten dieses Threads und die aller anderen Threads des Drafts
- **US-6.2** — die Antwort steht als Nachricht der KI im Thread, ihre Anweisungen sind zu Vorschlägen geworden
- **US-6.3** — während des Aufrufs zeigt die Karte einen Wartezustand und verhindert ein zweites Drücken
- **US-6.4** — eine nicht auflösbare Anweisung wird einzeln verworfen, der Thread sagt welche und warum, die übrigen entstehen normal
- **US-6.5** — eine Antwort ohne verwertbare Anweisung steht dennoch im Thread
- **US-6.6** — ohne eingerichteten Schlüssel sagt „KI fragen" das und versucht keinen Aufruf
- **US-6.7** — ein bereits beantworteter Thread lässt sich erneut fragen
- **US-6.8** — ein Thread ohne Anker kann nicht fragen und nennt den Grund
- **US-2.3** — vor dem Modellaufruf wird der Stand geschrieben
- **C-12** — ein Fehlschlag lässt Thread, Vorschläge und den Auszeichnungsbestand unverändert
- **C-13** — ohne Schlüssel bleibt die Anwendung vollständig bedienbar
- **C-11** — der Endpunkt validiert seine Eingabe

## Preconditions
- Ticket 08 stellt die `Suggestion`-Entität und den Speichervorgang bereit, der Dokument, Nachricht und Vorschlagszeilen in einer Transaktion schreibt und ohne React aufrufbar ist. Das Anlegen der Auszeichnungen selbst kommt aus Ticket 06.
- Ticket 06 stellt die Übersetzung einer Anweisung in Auszeichnungen samt unterscheidbaren Ablehnungsgründen und die Klartextprojektion bereit.
- Ticket 07 stellt die markierte Stelle als auswertbare Größe und die Thread-Karte mit Antwortfeld bereit.

## Touches
- Die Editor-Seite und die Thread-Karte aus Ticket 07, die „KI fragen" samt Warte- und Fehlzustand bekommen.
- `package.json`: das Vercel AI SDK und der Anthropic-Anbieter kommen hinzu. Die aktuelle stabile Version ist nachzuschlagen, nicht aus dem Gedächtnis zu setzen.
- Die README-Angaben zu `.env.local`.

## Provides
- Ein Adapter zum Modell, der die Änderungsanweisungen als strukturierte Antwort entgegennimmt und sie am Rand mit demselben Zod-Ansatz validiert wie jeder andere Endpunkt. Er kennt weder Marken noch ProseMirror.
- Eine Server Action, die **das Modell ruft und nichts schreibt**: sie bekommt die Thread-Kennung, baut den Kontext serverseitig aus den gespeicherten Daten und gibt Antworttext und validierte Anweisungen zurück. _Why: US-2.3 schreibt vor dem Aufruf, und US-2.5 macht ein Scheitern sichtbar — der Server sieht deshalb denselben Stand wie der Redakteur. Ließe man den Browser den Kontext mitschicken, hinge der Modellkontext an einer zweiten, ungeprüften Kopie des Dokuments._
- **Die Verarbeitung einer Antwort ist ein browserfreies Modul**: es nimmt einen `EditorState`, den Thread samt seiner markierten Stelle und die Anweisungen, ruft die Kommandos aus Ticket 06, sammelt die verworfenen samt Grund und gibt das neue Dokument, die Nachricht und die zu schreibenden Vorschlagszeilen zurück — jede mit der Thread-Kennung, ohne die sie nirgends hingehörte. **Geschrieben wird über den Speichervorgang aus Ticket 08**; dieses Modul schreibt selbst nicht. Es enthält keinen React-Import, damit der Seed aus Ticket 12 es unter `tsx` ziehen kann. Die React-Seite ist ein dünner Aufrufer darüber, der anschließend Dokument, Nachricht und Vorschlagszeilen in **einer** Transaktion schreibt. _Why: Ticket 12 muss denselben Weg aus dem Seed unter `tsx` gehen. Läge diese Verarbeitung in einem Hook, müsste das letzte Ticket des Laufs sie nachbauen — und drei bereits abgeschlossene Tickets anfassen._
- Ein austauschbarer Modellanbieter, den Tests durch einen gefälschten ersetzen.
- Ein aus dem Serverzustand gereichter Hinweis, **ob ein Schlüssel eingerichtet ist**. „KI fragen" ist ohne ihn sichtbar deaktiviert und nennt den Grund, statt beim Drücken zu scheitern — die Schaltfläche bleibt damit die erkennbar nächste Handlung, die US-12.3 verlangt.
- Modell aus `AI_MODEL` mit `claude-opus-5` als Vorgabe, Schlüssel aus `ANTHROPIC_API_KEY`.

## Out of scope
- **Der Server wendet nichts an.** Er darf das Dokument nicht schreiben — täte er es, wäre jede Eingabe des Redakteurs seit dem letzten Speichern überschrieben und seine Undo-Historie bei jeder Antwort dahin.
- Streaming. Ein Aufruf, ein Ergebnis.
- Ein zweiter Versuch bei mehrdeutigem Zitat. Zurückgestellt; der Thread sagt es und hört auf.
- Ein Demo- oder Mock-Modus im Betrieb. Der gefälschte Anbieter ist für Tests und für den Seed da, nicht als Produktmodus.
- Nebenläufige Anfragen über mehrere Threads. Zurückgestellt.
- Der Self-Check der Antwort. Non-goal.

## Verification
- Jeder Fall aus C-12 wird mit einem gefälschten Modell gepinnt — Fehlschlag, Zeitüberschreitung, schemawidrige Antwort: keine Nachricht, keine Zeile, keine Auszeichnung geschrieben, **und** ein währenddessen getipptes Zeichen steht danach noch da.
- US-6.4 braucht je einen Fall für nicht vorkommendes Zitat, mehrfach vorkommendes Zitat, Blockgrenze und Überlappung — die vier Ablehnungsgründe, die Ticket 06 unterscheidbar macht. Entscheidend ist, dass die **übrigen** Anweisungen derselben Antwort normal entstehen.
- US-6.1 pinnt den Inhalt des Kontexts, nicht seinen Wortlaut: dass `committedText` und nicht das rohe Dokument hineingeht, ist prüfbar und wichtig — sonst sähe das Modell den Text offener Einfügungen als bereits geschrieben an.
- C-13 pinnt mit leerer Umgebung: der Editor, die Threads und das Entscheiden funktionieren, allein „KI fragen" meldet sich als nicht eingerichtet.

## Record
**Commit:** c2c0678

**Decisions:**
- `suggestChange` gibt jetzt **seine Transaktion** neben dem Zustand heraus
  (`src/suggestions/suggest-change.ts:53`). Die Antwort muss in einem laufenden Tiptap-Editor
  landen, und das geht nur über `view.dispatch` — dieselbe Form, die `anchorThread`,
  `decideSuggestion` und `deleteThread` schon haben. Verworfen: den fertigen Zustand mit
  `view.updateState` setzen; Tiptap meldet sein `transaction`-Ereignis allein aus
  `dispatchTransaction`, und die Seitenleiste erführe von dem neuen Dokument nie etwas.
- Die verworfenen Anweisungen stehen **im Körper der Nachricht** und nicht daneben
  (`src/ai/apply-ai-answer.ts:88`). Die Spec verlangt, dass der Thread sagt, welche und warum,
  sagt aber nicht wo. Gewählt, weil von einer Antwort allein die Nachricht gespeichert wird —
  ein Hinweis an der Karte wäre mit dem nächsten Laden fort. Verworfen: eine zweite Nachricht
  mit `author: 'ki'`; eine Notiz über den Aufruf ist nichts, was die KI gesagt hat.
- Die Thread-Kennung steht **einmal** am Ergebnis statt an jeder Vorschlagszeile
  (`src/ai/apply-ai-answer.ts:31`). Das Ticket verlangt sie „jede mit der Thread-Kennung“; das
  Modul verarbeitet genau einen Thread, und dieselbe Angabe N-mal wäre dasselbe Wissen an N
  Stellen.
- Frist von 90 Sekunden je Aufruf (`src/ai/ask-model.ts:30`). Die Spec nennt keine. Ohne eine
  bliebe die Karte im Wartezustand stehen, bis jemand die Seite neu lädt — und ein Warten ohne
  Ende ist von einem nicht gemeldeten Fehlschlag nicht zu unterscheiden.
- Eine Antwort ohne Text wird abgewiesen, eine ohne Anweisung nicht
  (`src/ai/ai-answer.ts:37`). Die Spec erlaubt ausdrücklich null Anweisungen, schweigt aber
  zum leeren Antworttext; die Nachricht verlangt einen Körper, und eine leere Karte wäre
  schlimmer als ein gemeldeter Fehlschlag.
- Die Zustände der Karte heißen `ready`, `asking`, `failed`, `not-configured`,
  `without-anchor` und `not-ready` (`src/ai/ask-ai-state.ts:6`); die Spec benennt keine.
  `not-ready` kam aus der Code-Review: solange der Editor nicht steht, ist über den Anker
  nichts bekannt, und „diese Textstelle gibt es nicht mehr“ wäre eine falsche Behauptung über
  den Text des Redakteurs.
- `askPhases` führt den Zustand **je Thread** (`src/editor/use-draft.ts:262`), obwohl
  nebenläufige Anfragen über mehrere Threads ausdrücklich zurückgestellt sind. Eine einzelne
  laufende Kennung wäre nicht einfacher, ließe aber die Schaltfläche einer zweiten Karte
  bedienbar aussehen, ohne dass ein Druck etwas täte.
- `generateText` mit `Output.object` statt `generateObject` (`src/ai/ask-model.ts:42`).
  Letzteres ist in `ai` 7 als überholt gekennzeichnet und verweist auf ersteres.
- `blockKinds` und `BlockKind` sind von den Marken zu den Blockarten gewandert
  (`src/suggestions/block-kind.ts:9`). Befund der Code-Review: das Ticket verlangt, dass der
  Rand zum Modell weder Marken noch ProseMirror kennt, und der Weg zu drei Zeichenketten zog
  die ganze Markenmechanik mit herein.
- **Nebenbefund, hier behoben:** `useEditorState` wertet seinen Selektor nicht neu aus, wenn
  der Editor erst nach dem ersten Rendern entsteht (`src/editor/use-draft.ts:111`). Das
  Dokument stand deshalb bis zur ersten Bearbeitung überhaupt nicht zur Verfügung — seit
  Ticket 07 sortierte die Seitenleiste solange nicht nach der Position im Text, und hier hätte
  jede Karte einen verlorenen Anker gemeldet. Der Stand kommt jetzt aus dem Zustand des
  Editors, den eine Transaktion fortschreibt.
- `saveDraft` meldet, **ob** geschrieben wurde (`src/editor/use-draft.ts:102`). Ohne das ginge
  der Aufruf auch dann hinaus, wenn der Server einen anderen Stand vor sich hat als der
  Redakteur, und der Modellkontext hinge an einem Dokument, das es so nicht mehr gibt.

**Unresolved:**
- Der Browser fasst **jeden** Fehlschlag des Endpunkts zu einem Kartenzustand zusammen
  (`src/editor/use-draft.ts:299`), obwohl `AskAiFailure` vier Gründe unterscheidet. Befund der
  Code-Review; mit Begründung stehen gelassen: `not-configured` ist durch die gesperrte
  Schaltfläche unerreichbar, `without-anchor` durch die Prüfung vor **und** nach dem Aufruf,
  und `invalid` wäre ein Fehler im Aufrufer. Für den Redakteur ist die Aussage in allen
  Fällen dieselbe und wahr: die KI hat nicht geantwortet, sein Text ist unverändert. Die
  Unterscheidung bleibt am Endpunkt, weil dessen eigene Prüfungen sie festhalten.
- Die Orchestrierung des Fragens steht im Hook und nicht in einem Modul daneben
  (`src/editor/use-draft.ts:288`). Befund der Code-Review; abgelehnt: ein eigener Hook bräuchte
  Editor, Speicherweg, Thread-Änderung, Dokument, Konfiguration und Draft-Kennung als
  Argumente und wäre eine Grenze, durch die der Aufrufer ohnehin hindurchsehen müsste. Der
  Grund hinter dem Befund — dass sich Teile davon wegmutieren ließen — ist stattdessen mit
  Prüfungen geschlossen.
- Die Antwort des Modells ist in Länge und Anzahl unbegrenzt (`src/ai/ai-answer.ts:37`).
  Befund der Code-Review; nicht gebaut: keine Nachricht dieser Anwendung ist begrenzt, und
  eine Schranke allein für die KI wäre eine willkürliche Zahl an einer Stelle, an der sonst
  keine steht.

**Ohne Qualitätsprüfung abgegeben.** Auf ausdrückliche Anweisung lief allein die Code-Review,
und die nur eine Runde — eine bewusste Abwägung gegen die Abgabefrist. Niemand hat also
unabhängig geprüft, ob zu jedem zitierten Kriterium das **Richtige** gebaut wurde; geprüft
wurde die Umsetzung, nicht die Auswahl. Die Review fand zwei Blocker (ein geworfener Fehler
beim Anwenden ließ die Karte für immer im Wartezustand; nichts hielt fest, dass das Modell die
**markierte Stelle** und nicht das ganze Dokument als Ziel sieht — die Mutation blieb grün) und
neun weitere Befunde. Behoben sind beide Blocker, die ungeprüfte Frist am Endpunkt, das
ungeprüfte Nachlesen der markierten Stelle, der falsche Ankerhinweis im ersten Rendern, die
undeklarierte Abhängigkeit `@ai-sdk/provider`, der fehlende `server-only`-Riegel am Schlüssel,
ein doppelter C-12-Fall und die Markenmechanik am Rand zum Modell. Drei Befunde stehen oben
unter `Unresolved`.
