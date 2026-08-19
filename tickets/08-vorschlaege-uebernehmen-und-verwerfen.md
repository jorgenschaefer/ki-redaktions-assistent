---
id: 08
status: todo
depends_on: [06, 07]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Einen Vorschlag übernehmen oder verwerfen

## Satisfies
- **US-8.1** — Übernehmen eines `replace`: gelöschter Text weg, eingefügter verliert die Marke, Zeile `accepted` samt Protokollschnappschuss
- **US-8.2** — Verwerfen lässt den festgeschriebenen Text unverändert, Zeile `rejected`
- **US-8.3** — Übernehmen eines `setBlockType` setzt die Zielblockart, das Attribut ist fort
- **US-8.4** — andere offene Vorschläge bleiben unberührt
- **US-8.5** — ein bereits entschiedener Vorschlag lässt sich nicht erneut entscheiden
- **US-5.2** — einen Thread mit offenen Vorschlägen löschen verwirft sie und lässt den festgeschriebenen Text gleich
- **C-6** — `reconcile` gleicht Zeilen und Auszeichnungen beim Laden ab
- **C-20** — eine Entscheidung landet nicht in der Undo-Historie

## Preconditions
- Ticket 06 stellt die Übersetzung einer Anweisung in Auszeichnungen, die Klartextprojektion und die benannten Kommandos bereit.
- Ticket 07 stellt `Thread`, `Message`, den Speichervorgang in einer Transaktion und das Löschen eines Threads bereit.

## Touches
- Das Prisma-Schema, das um die `Suggestion`-Entität am `Thread` wächst.
- Der Ladeweg der Editor-Route, vor den `reconcile` tritt.
- Der Speichervorgang aus Ticket 06, der jetzt auch Vorschlagszeilen schreibt.
- Das Löschen eines Threads aus Ticket 06, das jetzt zuerst verwirft.

## Provides
- Die Entität `Suggestion` am `Thread`: mit Begründung, Status und dem erst beim Entscheiden geschriebenen Protokollschnappschuss. **Ohne gespeicherte Position** — Wortlaut und Ausgangsblockart eines offenen Vorschlags stehen im Dokument. Ihre Kennung wird **von außen gesetzt**, nicht von der Datenbank vergeben: sie entsteht im Kommando aus Ticket 06 und steht bereits in den Marken, bevor eine Zeile existiert. Dasselbe gilt für die Thread-Kennung aus Ticket 07.
- **Ein Speichervorgang, der Dokument, Threads, Nachrichten und Vorschlagszeilen zusammen in einer Transaktion schreibt** und **ohne React aufrufbar** ist — die Server Action ist der dünne Controller darüber. Ticket 10 lässt die Oberfläche ihn nach einer KI-Antwort aufrufen, Ticket 12 der Seed unter `tsx`. _Why: dies ist der eine Schreibweg. Läge er in einem Hook oder in der Server Action selbst, müsste der Seed ihn nachbauen._
- Kommandos zum Übernehmen und Verwerfen, die auf die Auszeichnungen wirken und unmarkierten Nutzertext im Inneren eines Vorschlags unangetastet lassen. **Sie sind dokumentrein**: sie bekommen einen `EditorState` und eine Vorschlagskennung, kennen keine Datenbankzeile, und ein Vorschlag ohne Auszeichnungen im Dokument wird als nicht offen abgelehnt.
- **Der Erfolgswert des Entscheidens enthält den Protokollschnappschuss** — die abgeleitete Vorschlagsart und den Text, der den Vorschlag kennzeichnet —, aus dem Dokument gelesen, **bevor** die Transaktion die Auszeichnungen entfernt. Den Statuswechsel schreibt der Aufrufer damit im selben Speichervorgang. _Why: die Vorschlagsart wird nicht gespeichert, und nach dem Übernehmen sind die Marken fort. Wer den Schnappschuss erst danach bauen will, hat nichts mehr, woraus. Dies ist das Gegenstück zum Erfolgswert der Anlege-Kommandos aus Ticket 06._ _Why: das Erfolgskriterium der Spec verlangt, dass diese Mechanik gegen einen nackten `EditorState` prüfbar ist. Nähmen die Kommandos Zeilen entgegen, wäre sie es nicht mehr._
- Die serverseitige Abgleichung `reconcile`, die beim Laden Zeilen ohne Auszeichnung löscht, entschiedene Zeilen als Protokoll behält und deren etwaige Auszeichnungen entfernt, Auszeichnungen ohne Zeile aus dem Dokument nimmt — und Threads dabei **nie** löscht. **Was sie bereinigt, schreibt sie auch zurück**, Dokument wie Zeilen, in derselben Transaktion: ein zweites Laden findet sonst denselben Widerspruch wieder vor, und das gespeicherte Dokument bliebe dauerhaft uneins mit den gespeicherten Zeilen.
- Die aus den Auszeichnungen abgeleitete Vorschlagsart. Sie wird nicht gespeichert.

## Out of scope
- Die Veralten-Sperre — Ticket 09. Hier ist jeder offene Vorschlag übernehmbar.
- Jede Oberfläche: keine Schaltflächen, keine Karte, keine Tastaturführung — Ticket 11.
- Sammelaktionen je Thread („alle übernehmen"). Zurückgestellt; das Löschen eines Threads verwirft, das ist etwas anderes.
- Ein Rückgängig, das eine Entscheidung zurückholt. Non-goal, und C-20 macht es ausdrücklich unerreichbar.

## Verification
- Die vier Zellen von Übernehmen × Verwerfen je Vorschlagsart gehören einzeln gepinnt, gegen einen nackten `EditorState`.
- US-8.1 und US-8.2 pinnen gegen `committedText`, nicht gegen das rohe Dokument-JSON: offene Vorschläge liegen im gespeicherten Dokument, und „der Text bleibt unverändert" ist eine Aussage über die Projektion.
- C-6 braucht je einen Fall für Zeile-ohne-Auszeichnung, Auszeichnung-ohne-Zeile, entschiedene Zeile — **und** je einen für einen `setBlockType`-Vorschlag und für einen Thread ohne Anker. Ein Blockart-Vorschlag trägt als einziger keine Marke; eine Umsetzung, die nur nach Marken sucht, löscht ihn beim Laden. Ein Thread ohne Anker hat ihn verloren und muss überleben.
- C-20 pinnt so: übernehmen, Rückgängig auslösen, und die Marken sind **nicht** wieder da.
- US-8.5 pinnt am Kommando: ein Vorschlag, dessen Auszeichnungen nicht mehr im Dokument stehen, ist nicht offen und wird abgelehnt. Dass eine nie vergebene Kennung dieselbe Ablehnung bekommt, ist richtig und kein Mangel — beide sind nicht entscheidbar.
- `reconcile` pinnt zweimal laden: der zweite Ladevorgang darf nichts mehr zu bereinigen finden.
- **Ein Thread *mit* Anker überlebt `reconcile` unverändert** — eigener Testfall, und der wichtigste. `threadAnchor` ist eine Auszeichnung wie die anderen, trägt aber `threadId` statt `suggestionId`, und die gebaute Invariantenprüfung bündelt alles nach `suggestionId`. Eine Umsetzung, die diese Bündelung für „Auszeichnung ohne Zeile entfernen" wiederverwendet, streift beim ersten Laden **jeden** Anker ab: jeder Thread wäre ankerlos, „KI fragen" überall gesperrt und jede Karte zeigte den Hinweis auf die verlorene Stelle. Marken der Vorschläge werden gegen Vorschlagszeilen abgeglichen, Ankermarken gegen Thread-Zeilen — nie gegeneinander.
