---
id: 07
status: done
depends_on: [05, 06]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Eine Textstelle markieren und in einem Thread kommentieren

## Satisfies
- **US-3.1** — Auswahl kommentieren erzeugt Thread, `threadAnchor` und verankerten Wortlaut
- **US-3.2** — bei leerer Auswahl ist die Aktion nicht verfügbar
- **US-3.3** — Anker dürfen einander überlappen
- **US-4.1** — Antworten hängen chronologisch an und sind danach unveränderlich
- **US-5.1** — einen Thread ohne offene Vorschläge löschen lässt den Text unberührt
- **US-5.3** — Löschen fragt nicht nach
- **US-10.5** — Threads stehen in der Reihenfolge ihrer Position im Text
- **US-12.2** — ein Draft ohne Threads erklärt in der Seitenleiste, wie man beginnt
- **C-3** — auch `threadAnchor` setzt `excludes: ''` und `inclusive: false`
- **C-7** — ein Speichervorgang schreibt Dokument, Threads und Nachrichten in einer Transaktion
- **C-11** — jeder Server-Endpunkt validiert seine Eingabe

## Preconditions
- Ticket 05 stellt den montierten Editor, die Werkzeugleiste und den Speicherweg für das Dokument bereit.
- Ticket 06 stellt die Klartextprojektion `committedText` bereit, eingeschränkt auf einen Bereich. Der verankerte Wortlaut eines Threads ist diese Projektion über die Auswahl, nicht ihr roher Text — liegt eine offene Einfügung darin, gehört ihr Text nicht dazu.
- Ticket 04 stellt die `threadAnchor`-Marke bereit.

## Touches
- Die `threadAnchor`-Marke aus Ticket 04: sie muss `excludes: ''` tragen, damit zwei Anker nebeneinander bestehen können. Der gebaute Code setzt es bereits über die geteilten Markeneinstellungen — der Test dazu fehlt und gehört hierher.
- Das Prisma-Schema, das bisher nur `Draft` kennt.
- Der Speicherweg aus Ticket 05, der jetzt mehr als das Dokument schreibt.
- Die Editor-Seite, die zweispaltig wird.

## Provides
- Die Entitäten `Thread` und `Message` am `Draft`-Aggregat, die mit ihm fallen. Ein Thread trägt den beim Anlegen einmal festgehaltenen verankerten Wortlaut und hat weder `kind` noch `resolved`.
- Der Begriff *markierte Stelle* als auswertbare Größe: die Spanne von der ersten bis zur letzten `threadAnchor`-Marke eines Threads. Ihr Text ist die `committedText`-Projektion aus Ticket 06 über diese Spanne. Ticket 10 löst Zitate darin auf.
- Eine Seitenleiste, die Threads in Dokumentreihenfolge zeigt, mit einer Karte je Thread und einem Antwortfeld.
- **Ein Kommando, das einen Thread über einer Spanne verankert, ohne Browser** — gegen einen nackten `EditorState` aufrufbar wie die Vorschlagskommandos. Die Oberfläche ist ein dünner Aufrufer darüber. _Why: Ticket 12 muss einen verankerten Thread aus dem Seed unter `tsx` erzeugen; ohne diesen Weg bliebe ihm nur handgeschriebenes JSON, das US-11.4 gerade verbietet._
- Ein Speichervorgang, der Dokument, Threads und Nachrichten in **einer** Transaktion schreibt.

## Out of scope
- Vorschläge jeder Art. Die Karte zeigt in diesem Ticket nur den verankerten Wortlaut und den Verlauf.
- „KI fragen" — Ticket 10. Auch keine Schaltfläche, die nichts tut.
- Das Verwerfen offener Vorschläge beim Löschen eines Threads (US-5.2) — Ticket 08, wenn es Vorschläge gibt.
- Erledigen und Wiederöffnen von Threads. Non-goal; es gibt nur Löschen.
- Der Fall „Anker verloren" (US-10.4) — Ticket 11.

## Verification
- US-3.3 pinnt an der Markenspezifikation, nicht an der Oberfläche: zwei `threadAnchor`-Marken verschiedener Threads über demselben Text dürfen einander nicht verdrängen. Ohne `excludes: ''` verschwindet der erste Anker lautlos, und genau das muss der Test sehen.
- US-10.5 braucht einen Stichentscheid für zwei Anker an derselben Anfangsposition; die Spec nennt die Anlegereihenfolge.
- C-7 pinnt mit einem erzwungenen Fehler in der Mitte: nichts ist geschrieben.
- **Der verankerte Wortlaut wird gegen einen Anker geprüft, in dem eine offene Einfügung liegt.** Er ist die `committedText`-Projektion über die Spanne, nicht ihr roher Text — `textBetween` nähme den Text der Einfügung mit auf, der nie festgeschrieben wurde, und der Thread trüge fortan ein Zitat, das im Dokument so nie stand. Ein Test ohne offene Vorschläge im Anker fängt diesen Unterschied nicht.
- Ebenso gepinnt: die Spanne der markierten Stelle reicht von der **ersten bis zur letzten** Ankermarke, auch wenn der Redakteur mitten hineingetippt hat und die Marke dort ein Loch hat.

## Record
**Commit:** ca1f43d

**Decisions:**
- Vor diesem Lauf lag der abgebrochene Lauf desselben Tickets im Arbeitsbaum — Domänen- und
  Speicherschicht, uncommittet, mit rotem Typecheck. Übernommen statt verworfen, und jeder
  mitgebrachte Test durch Mutation nachgeprüft: Verhalten gebrochen, Rot bestätigt,
  zurückgesetzt. Das belegt am fertigen Code, was ein RED-Lauf nur am Stummel belegt.
  Nachgeprüft wurden `quotedText` als Projektion, die leere Spanne, `removeThreadAnchor`,
  Stichentscheid und Ankerlosigkeit der Reihenfolge, sowie C-7, die Löschung eines Threads und
  die Unveränderlichkeit einer Nachricht.
- „Kommentieren" steht als eigene Gruppe in der bestehenden Werkzeugleiste
  (`editor-toolbar.tsx:100`); ihr Name heißt jetzt „Textgestaltung und Kommentare", weil sie
  nicht mehr nur Text gestaltet. Verworfen: eine zweite Leiste daneben — sie verdoppelte
  Gestaltung und Fokusbehandlung für eine einzige Schaltfläche.
- Der erste Kommentar wird in einem Dialog geschrieben, sodass Thread, Anker und erste
  Nachricht zusammen entstehen (`comment-dialog.tsx:22`). Verworfen: erst einen leeren Thread
  anlegen und die erste Nachricht über das Antwortfeld der Karte schreiben — US-3.1 nennt die
  Nachricht als Teil des Anlegens, und eine Karte ohne Nachricht zeigte nur ihren Wortlaut.
- Verankern und Entfernen bleiben aus der Undo-Historie heraus (`anchor-thread.ts:62`). Die
  Spec schweigt dazu: C-20 nennt allein Übernehmen und Verwerfen. Gewählt, weil die Karte in
  der Seitenleiste die Historie nicht kennt — Ctrl-Z nähme dem Dokument den Anker und ließe
  die Karte stehen, oder holte den Anker eines gelöschten Threads zurück, dessen Karte fort
  ist. `reconcile` (C-6) räumte das erst beim nächsten Laden weg.
- Ein Speichervorgang schickt die Threads vollständig; was nicht dabei ist, ist gelöscht
  (`draft-storage.ts:66`). Verworfen: ein eigener Löschendpunkt — er brauchte eine zweite
  Transaktion neben der aus C-7 und könnte gegen sie verlieren.
- Jede Änderung an den Threads stößt selbst einen Speichervorgang an (`use-draft.ts:120`).
  US-2 nennt diesen Auslöser nicht, wohl aber US-2.6 für das Entscheiden eines Vorschlags, und
  aus demselben Grund: Antworten und Löschen finden an der Karte statt, das Textfeld verliert
  dabei nie den Fokus, und ohne ihn überstünde keine der beiden einen Reload.
- Der Hook heißt jetzt `useDraft` (`src/editor/use-draft.ts`) statt `useDraftDocument`: er
  führt Dokument **und** Threads, und der Domänenstamm läuft damit durch `saveDraftAction`,
  `saveDraftRecord` und `SaveDraft` hindurch.
- Der `Touches`-Punkt „der Test zu C-3 fehlt und gehört hierher" trifft nicht zu. Er steht
  bereits: `suggestion-markup.test.ts:20` läuft über `markupMarkNames` und deckt `threadAnchor`
  mit ab. Durch Mutation nachgeprüft — ohne `excludes: ''` fällt er. Kein zweiter geschrieben.

**Unresolved:**
- Eine Auswahl, die **ganz** unter einer offenen Einfügung liegt, ergibt `quotedText: ''`
  (`anchor-thread.ts:41`); die Karte verlöre über `aria-label={thread.quotedText}`
  (`thread-card.tsx:39`) ihren zugänglichen Namen. Nicht behoben: der Zustand setzt einen
  offenen Vorschlag im Anker voraus, und Vorschläge jeder Art sind hier `Out of scope` — heute
  ruft nichts in der Oberfläche `suggestChange` auf. Die Auswahl abzulehnen wäre falsch, denn
  die Stelle existiert und ist der KI gegenüber sinnvoll; eine Ersatzbeschriftung der Karte
  wäre erfundene Oberfläche für einen unerreichbaren Fall. Gehört zu Ticket 10 oder 11.
- `body` und `quotedText` tragen keine Längenobergrenze (`thread-schema.ts:21`, `:27`), während
  `draftTitleSchema` an derselben Vertrauensgrenze eine hat. Nicht behoben: jede Zahl wäre hier
  erfundene Richtlinie, und die Spec nennt keine.
- `crypto.randomUUID()` (`anchor-thread.ts:32`, `use-draft.ts:210`) verlangt im Browser einen
  sicheren Kontext. Über `localhost` und HTTPS gegeben, über eine ungesicherte Herkunft nicht —
  dieselbe Einschränkung, die schon Ticket 06 festhielt.

**Ohne Qualitätsprüfung abgegeben.** Auf Anweisung lief allein die Code-Review, und die nur
einmal ohne zweite Runde — eine bewusste Abwägung gegen die Abgabefrist. Niemand hat also
unabhängig geprüft, ob zu jedem zitierten Kriterium das **Richtige** gebaut wurde; geprüft
wurde die Umsetzung, nicht die Auswahl. Die Code-Review fand zwei Blocker (Thread-Änderungen
erreichten den Server nicht; Upsert nicht auf den Draft eingegrenzt), beide behoben und je mit
einem zuvor roten Test gepinnt.
