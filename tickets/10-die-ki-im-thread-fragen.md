---
id: 10
status: todo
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
