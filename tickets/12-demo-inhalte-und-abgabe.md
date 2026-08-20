---
id: 12
status: done
depends_on: [11]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Einen Demo-Draft mitliefern und die Abgabe fertigstellen

## Satisfies
- **US-11.1** — ein frischer Clone zeigt nach der Migration einen Demo-Draft zu Stadtgrün, Straßenbäumen oder Parks
- **US-11.2** — er enthält einen Thread mit Frage, KI-Antwort und mindestens drei offenen Vorschlägen, darunter je einer vom Typ `insert`, `delete` und `setBlockType`
- **US-11.3** — Übernehmen und Verwerfen funktionieren dort ohne gesetzten Schlüssel vollständig
- **US-11.4** — der Seed erzeugt die Vorschläge über dieselben Kommandos wie die Anwendung
- **US-12.1** — ohne Draft erklärt ein leerer Zustand, was ein Draft ist, und bietet das Anlegen an _(steht seit Ticket 02; hier nur noch gegen das Kriterium gepinnt)_
- **US-12.3** — ein Thread ohne KI-Antwort bietet „KI fragen" sichtbar als nächste Handlung an _(die Schaltfläche samt deaktiviertem Zustand baut Ticket 10; hier nur noch gegen das Kriterium gepinnt)_
- **C-13** — ohne Schlüssel bleibt alles außer dem Modellaufruf bedienbar
- **C-14** — kein Schlüssel, kein Geheimnis, kein privates Token im Repository
- **C-15** — der Setupweg läuft auf einem frischen Clone ohne Docker und ohne Umgebungsvariable
- **C-17** — die README trägt Setup, bekannte Einschränkungen und die Notizen zur Nutzung agentischer Coding-Werkzeuge

## Preconditions
- Ticket 11 stellt die vollständige Karte und die Diff-Darstellung bereit — der Demo-Draft ist erst dann etwas, das man ansehen kann.
- Ticket 10 stellt die **browserfreie** Verarbeitung einer Modellantwort bereit — auflösen, anwenden, in einer Transaktion schreiben —, die der Seed mit einer fest hinterlegten Antwort aufruft, statt den Weg ein zweites Mal zu bauen.
- Ticket 07 stellt das browserfreie Verankern eines Threads bereit; Ticket 08 den Speichervorgang, der Dokument, Threads, Nachrichten und Vorschlagszeilen in **einer** Transaktion schreibt und ohne React aufrufbar ist.
- **Was der Seed importieren darf, ist eingeschränkt:** unter `--conditions=react-server` löst auch `react` auf seine Server-Variante auf, die keine Hooks kennt. Ein Modul, das der Seed zieht, darf deshalb weder `@tiptap/react` noch eine Datei mit React-Hooks mitbringen. Die browserfreien Bausteine aus 05, 07, 08 und 10 sind genau deshalb von ihren React-Aufrufern getrennt.
- Ticket 01 stellt die Seedschicht als Mechanik ohne Inhalt bereit.
- Ticket 04 stellt den Weg bereit, einen vollständig bestückten `EditorState` **ohne Browser** zu bauen. Darauf steht dieses Ticket: `prisma/seed.ts` läuft unter `tsx` in Node, und ohne diesen Weg gäbe es keine Möglichkeit, die Vorschlagskommandos außerhalb eines Browsers aufzurufen — der Seed müsste Dokument-JSON von Hand schreiben, was US-11.4 gerade verbietet.

## Touches
- Die Seedschicht aus Ticket 01, die bis heute nur eine Zeile ausgibt.
- **`package.json` braucht `"postinstall": "prisma generate"`.** _Nachgemessen: `/src/generated` steht in `.gitignore`, `@prisma/client` 7 bringt keinen eigenen Haken mehr mit, und `prisma migrate dev` erzeugt den Client **nicht** — die Datei behielt ihre Änderungszeit über einen vollständigen `migrate dev` hinweg. Auf einem frischen Clone findet `npm run dev` deshalb `@/generated/prisma/client` nicht. Das ist ein Mangel im **bereits gebauten** Stand, kein neuer._
- **Der Seed läuft über `npx prisma db seed`, nicht über `migrate dev`.** _Nachgemessen: die Ausgabe von `migrate dev` enthält keine Seed-Zeile, und `prisma migrate dev --help` erwähnt Seeding nicht; `prisma db seed` dagegen lädt `prisma.config.ts` und führt den Befehl aus. Die README muss den Schritt nennen._
- **Der Seed-Befehl in `prisma.config.ts`.** Er lautet heute `tsx prisma/seed.ts` und muss `tsx --conditions=react-server prisma/seed.ts` lauten. _Nachgemessen, nicht vermutet: `src/db/prisma.ts` importiert `server-only`, dessen `exports`-Karte außerhalb eines Bündlers auf ein Modul zeigt, das beim Laden bedingungslos wirft — „This module cannot be imported from a Client Component module". Unter `tsx` scheitert damit **jeder** Weg des Seeds zur Datenbank, auch über die Datenzugriffsfunktionen, die denselben Client importieren. Mit der Bedingung `react-server` löst dieselbe Karte auf ein leeres Modul auf und der Zugriff funktioniert; beides ist an diesem Arbeitsbaum geprüft worden. Der `@/`-Alias löst unter `tsx` auf, das ist nicht das Problem._
- Die Startseite: ihr leerer Zustand steht bereits aus Ticket 02 und braucht keine neue Umsetzung — nur einen Test, der ihn an US-12.1 bindet. **Nicht neu bauen.**
- `README.md`, deren Abschnitt zur Nutzung agentischer Werkzeuge als Platzhalter dasteht.

## Provides
- Ein vorführbarer erster Eindruck ohne jede Konfiguration.

## Out of scope
- Ein Demo-Modus als Betriebsmodus. Der aufgezeichnete Anbieter füllt den Seed; wer im Betrieb fragt, braucht einen Schlüssel, und ohne bekommt er eine klare Meldung statt einer stillen Fälschung.
- Mehr als ein Demo-Draft. Einer, der etwas zeigt, schlägt drei, die sich wiederholen.
- Der Self-Check der KI. Non-goal, und die Aufgabenstellung nennt ihn Kür mit dem Hinweis, ihn lieber wegzulassen.

## Verification
- **US-11.4 ist der Kern dieses Tickets und keine Formsache.** Von Hand geschriebenes Dokument-JSON mit Marken kann Zustände erzeugen, die `reconcile` beim Laden wieder wegräumt — der Seed wäre dann still wirkungslos, und niemand merkte es, bis der Prüfer den leeren Draft sieht. Der Seed muss die Kommandos aus Ticket 06 und 08 aufrufen.
- C-15 ist eine dokumentierte Prüfung an einem **frisch geklonten** Arbeitsbaum, nicht eine Behauptung: klonen, `npm install`, `npx prisma migrate dev`, `npx prisma db seed`, `npm run dev`, den Demo-Draft öffnen, einen Vorschlag übernehmen. Ein bestehender Arbeitsbaum beweist hier nichts — er hat den generierten Client schon.
- C-14 prüft `git grep` auf die Gestalt eines Schlüssels und dass `.env.local` nicht versioniert ist.
- C-17 prüft gegen die Aufzählung in der Spec: Setup, bekannte Einschränkungen einschließlich der Ein-Block-Grenze, und welche Werkzeuge in welchen Phasen eingesetzt wurden, wo ihre Vorschläge übernommen und wo sie verworfen wurden.

## Record
**Commit:** 7377cb4

**Decisions:**
- Der Seed überspringt sich, wenn ein Draft mit dem Demo-Titel dasteht — `src/demo/demo-draft.ts:72`. Die Spec sagt zur Wiederholung nichts, und `prisma db seed` wird von Hand aufgerufen; zwei gleiche Drafts nebeneinander verwirrten einen Prüfer. Verworfen: eine feste Kennung für den Demo-Draft, die `createDraft` nicht entgegennimmt und die den Anlegeweg allein für den Seed aufgebohrt hätte.
- Die Zeile des Drafts entsteht **nach** den Inhalten — `src/demo/demo-draft.ts:88`. Befund der Codeprüfung, an einem frischen Clone nachgestellt: brach das Bauen über `createDraft` ab, blieb ein leerer Draft stehen, den die Sperre oben für den fertigen hielt, und kein weiterer Seed kam je wieder an ihm vorbei.
- Die Frage des Redakteurs trägt eine Anlegezeit eine Minute vor der Antwort — `src/demo/demo-draft.ts:92`. Ohne Abstand entschiede bei gleicher Millisekunde die Kennung, in welcher Reihenfolge das Gespräch dasteht.
- **Querschnittlich:** die Vorschläge einer Antwort tragen ihren Platz als Millisekunde in der Anlegezeit — `src/ai/apply-ai-answer.ts:77`. Das ist Code aus Ticket 10; der Fehler wird erst hier sichtbar, weil erst der Demo-Draft drei Vorschläge einer Antwort nebeneinander zeigt. Die Codeprüfung hat über 300 Läufe gemessen, dass die gespeicherte Reihenfolge in 241 Fällen von der Anlegereihenfolge abwich — die Karte widersprach damit dem Antworttext, der die Änderungen aufzählt.
- Die Nachrichten-Fabrik des Redakteurs steht jetzt im Domänenmodul — `src/threads/thread.ts:57`; `use-draft.ts` und der Seed hatten je eine eigene Abschrift.
- C-14 wird nicht nur von Hand geprüft, sondern von `setup.test.ts:56`: der Test liest jede versionierte Datei auf die Gestalt eines Schlüssels. Bewusst über `git ls-files` statt über einen Verzeichnisdurchlauf — das ist die Prüfung, die die Spec nennt.

**Verifikation von C-15 (dokumentiert, nicht behauptet):** an einem aus `git ls-files` neu aufgebauten Arbeitsbaum in `/tmp` ohne `node_modules`, ohne `/src/generated`, ohne Datenbank und ohne gesetzten Schlüssel: `npm install` erzeugte den Prisma-Client über den neuen `postinstall`; `npx prisma migrate dev` legte die Datenbank an; `npx prisma db seed` meldete „Demo-Draft eingespielt"; `npm run dev` startete. `GET /` lieferte 200 mit dem Demo-Titel, `GET /drafts/<id>` 200 mit dem Gespräch, den drei offenen Vorschlagszeilen und `aiConfigured: false`. Nach den Prüfbefunden ein zweites Mal gelaufen: der zurückgelesene Draft trägt „redakteur → ki" und `setBlockType, delete, insert`, alle drei `pending`.

**Unresolved:**
- **Das Ticket ist ohne Qualitätsprüfung ausgeliefert** — auf ausdrückliche Anweisung, als Abwägung gegen die Abgabefrist. Gelaufen ist allein die Codeprüfung, und die nur eine Runde. Ihre Befunde sind eingearbeitet.
- Der letzte Schritt der C-15-Prüfung — im Browser einen Vorschlag übernehmen — ist **nicht** ausgeführt: in dieser Umgebung steht kein Browser zur Verfügung. Gehalten ist er zweifach daneben: `src/demo/demo-draft.test.ts:64` entscheidet jeden der drei Vorschläge gegen das **tatsächlich gespeicherte** Dokument, und die Oberfläche darüber hängt an den Tests aus Ticket 11.
- `setup.test.ts` ruft `git` auf. Wird die Abgabe je als Archiv ohne `.git` ausgepackt, scheitern die beiden Prüfungen zu C-14 mit einem Fehler statt grün zu laufen. Stehen gelassen: die Spec nennt `git grep` als die Prüfung, und die Abgabe ist ein Repository.
- Die Vorschläge einer Antwort setzen ihre Anlegezeit auf `Date.now() + Platz` — bei mehr als tausend Vorschlägen in einer Antwort läge die letzte eine Sekunde in der Zukunft. Unerreichbar: eine Antwort trägt eine Handvoll Anweisungen.
- **Spec-Widerspruch, nicht behoben:** US-11.1 sagt, der Demo-Draft stehe „nach `npx prisma migrate dev`" da, C-15 verlangt dafür den eigenen Befehl `npx prisma db seed`. Prisma 7 führt beim Migrieren keinen Seed mehr aus; gebaut ist C-15, und die `Touches` dieses Tickets halten die Messung fest. Der Wortlaut von US-11.1 ist so nicht erfüllbar.
- Die Entwicklungsdatenbank dieses Arbeitsbaums (`prisma/dev.db`, nicht versioniert) hat den Demo-Draft aus einem Lauf **vor** der Reihenfolgekorrektur. Wer ihn dort in der richtigen Reihenfolge sehen will, löscht ihn und ruft `npx prisma db seed` erneut auf.
