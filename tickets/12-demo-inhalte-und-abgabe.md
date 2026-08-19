---
id: 12
status: todo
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
