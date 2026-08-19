# Feature: Vorschläge der KI im Thread

## Why

Der Redakteur schreibt einen Text und will an einer bestimmten Stelle Rat, nicht
einen neu geschriebenen Absatz. Heute steht der Editor samt Auszeichnungen, aber
nichts erzeugt Vorschläge: Spec 001 hat den Mechanismus gebaut und die KI
ausdrücklich ausgeschlossen. Diese Spec schließt den Kreis — markieren,
kommentieren, die KI fragen, ihre begründeten Änderungen als Diff sehen und
einzeln entscheiden.

Sie ersetzt die geplante Dreiteilung in 001/002/003. Deren Reihenfolge — erst der
Mechanismus mit einem menschlichen Aufrufer, dann die KI — war unter drei Wochen
richtig und stellt unter der Abgabefrist das bewertete Merkmal hinten an.

## Success criteria

- Ein Prüfer klont frisch, führt `npm install && npx prisma migrate dev && npm run dev`
  aus, **setzt keinen API-Key** und sieht sofort einen Demo-Draft mit offenen
  Vorschlägen im Text, den zugehörigen Karten in der Seitenleiste und dem
  Gespräch, aus dem sie stammen. Übernehmen, Verwerfen und die Veralten-Sperre
  sind ohne jede Konfiguration vorführbar.
- Mit gesetztem Schlüssel gilt derselbe Weg live: Textstelle markieren,
  kommentieren, „KI fragen", und die Antwort steht als Nachricht im Thread mit
  null bis mehreren einzeln entscheidbaren Vorschlägen darunter.
- Ein Textvorschlag ändert **nur** Text innerhalb der markierten Stelle; ein
  Blockart-Vorschlag wirkt auf den Block, der sie enthält, und ändert dessen Text
  nicht. Die KI schreibt nirgends das Dokument neu.
- Dokument, Threads, Nachrichten und offene Vorschläge überstehen einen Reload
  unverändert.
- Ein Vorschlag, dessen Wortlaut oder Ausgangsblockart nicht mehr zum Dokument
  passt, ist **nicht übernehmbar** — weder in der Oberfläche noch im Modul.
- Jede Mechanik aus **US-7 bis US-9** — Anweisung zu Auszeichnungen, Übernehmen,
  Verwerfen, Veralten — ist als Aufruf eines benannten Modulkommandos gegen einen
  nackten `EditorState` prüfbar: ohne Browser, ohne React, **ohne Modellaufruf**.
  _US-5 und US-6 gehören nicht dazu; sie schreiben Datenbankzeilen beziehungsweise
  rufen das Modell._

## Non-goals

- **Kein Vorschlagen-Modus.** Jeder Änderungsvorschlag stammt von der KI; der
  Redakteur schreibt ausschließlich im Bearbeiten-Modus. _Why: Mensch und KI sollen gemeinsam schreiben, und der zweite Aufrufer, den der
  Modus beweisen sollte, ist jetzt die KI selbst._
- **Kein ankerloser Dokument-Thread.** Jedes Gespräch hängt an einer markierten
  Textstelle. _Why: ADR-0004 — ein Chat ohne Textbezug zwingt den Nutzer, die
  Stelle zu beschreiben._
- **Kein Erledigen und Wiederöffnen von Threads.** Es gibt Löschen, sonst nichts;
  die Seitenleiste wächst.
- **Kein Rückgängig nach dem Entscheiden** eines Vorschlags.
- **Kein Zeichenzähler.** `committedText` entsteht als Projektion, wird aber nicht
  angezeigt.
- **Kein entprelltes Autospeichern** — siehe `IDEAS.md`. Gespeichert wird an
  festen Auslösern (US-2).
- **Kein Self-Check der KI.** Von der Aufgabenstellung als Kür bezeichnet.
- **Keine gleichzeitige Bearbeitung eines fremd geöffneten Drafts**, kein Export,
  keine Bilder, Links, Tabellen oder Fußnoten, keine Authentifizierung, keine
  mobile Ausarbeitung unter 1024 px.
- **Keine vorgeschlagene Zeichenformatierung und keine vorgeschlagene
  Listenstruktur.** Vorschlagbare Blockarten sind Absatz, Überschrift 2 und
  Überschrift 3.
- **Keine Vorschläge über Blockgrenzen hinweg.**
- **Kein Erstentwurf über mehrere Absätze.** Die KI ändert nur vorhandenen Text;
  ein leerer Draft wird begonnen, indem der Redakteur ein Wort schreibt, es
  markiert und die KI bittet, daraus einen Absatz zu machen (C-18).

## Constraints

- **C-1** IF eine Transaktion weder den Meta-Marker des Moduls noch den der
  Undo-Historie trägt, THEN shall das System alle `insertion`-, `deletion`- und
  `threadAnchor`-Marken sowie `blockTypeChange`-Attribute aus dem von ihr
  eingefügten Inhalt entfernen. _Verifiziert durch zwei Unit-Tests: Tippen mitten
  in einen markierten Bereich erzeugt unmarkierten Text; Rückgängig stellt die
  Marken wieder her._ _(Gebaut in Ticket 04.)_
- **C-2** IF Inhalt eingefügt wird (Paste), THEN shall das System Vorschlags- und
  Ankermarken sowie `blockTypeChange`-Attribute daraus entfernen. _Verifiziert
  durch Unit-Test gegen `transformPasted`._ _(Gebaut in Ticket 04.)_
- **C-3** Die Vorschlagsmarken **und `threadAnchor`** shall `excludes: ''` und
  `inclusive: false` setzen. _Verifiziert durch Unit-Test: zwei `deletion`-Marken
  verschiedener Vorschläge über demselben Text löschen einander nicht, und ebenso
  zwei `threadAnchor`-Marken verschiedener Threads._ _Why für `threadAnchor`:
  US-3.3 erlaubt einander überlappende Anker ausdrücklich. Das setzt zwei
  Ankermarken in einer Markenmenge voraus, was ProseMirror nur mit `excludes: ''`
  zulässt — ohne die Angabe verdrängte der zweite Anker den ersten lautlos._ _Why: die KI ist der einzige
  Erzeuger und kann diesen Zustand herstellen, den ein Mensch nie erreicht hätte._
- **C-4** WHILE ein Vorschlag offen ist, shall gelten: seine Marken liegen in
  genau einem Textblock; sie bilden einen zusammenhängenden Bereich, dessen
  Inneres allein durch unmarkierten Nutzertext unterbrochen sein darf; innerhalb
  dieses Bereichs liegen keine Marken eines anderen Vorschlags; kein Zeichen
  trägt gleichzeitig `insertion` und `deletion`; und ein Block trägt höchstens
  **ein** `blockTypeChange`-Attribut. _Verifiziert durch die
  Invarianten-Prüffunktion `findSuggestionInvariantViolations(doc)`, die die
  Mechanik-Tests nach jeder Operation aufrufen._ _Why: dass keine Auszeichnung
  ohne Vorschlagszeile dasteht, prüft diese Funktion **nicht** — sie sieht nur das
  Dokument und keine Zeilen. Das ist die Aufgabe von `reconcile` (C-6)._
- **C-5** Das Editor-Schema shall aus einer geteilten Extension-Liste in einem
  Modul ohne `'use client'` abgeleitet werden, die Client, Server und Tests
  gemeinsam importieren. _Verifiziert dadurch, dass serverseitiger `reconcile`
  und Editor dieselbe Liste benutzen._
- **C-6** `reconcile(docJSON, suggestions, threads)` shall beim Laden eines Drafts
  auf dem Server und vor dem Erzeugen des Editors laufen. **„Auszeichnung" meint
  hier durchgehend Marken *und* `blockTypeChange`-Attribute.** Es gilt: offene
  Vorschlagszeilen ohne zugehörige Auszeichnung löschen; entschiedene Zeilen als
  Protokoll behalten und ihre etwa noch vorhandenen Auszeichnungen aus dem
  Dokument entfernen; Auszeichnungen ohne zugehörige Zeile aus dem Dokument
  entfernen. **Threads werden dabei nie gelöscht** — ein Thread ohne
  `threadAnchor` hat seinen Anker verloren (US-10.4) und muss überleben.
  _Verifiziert durch Test je Fall, einschließlich je eines Falls für einen
  `setBlockType`-Vorschlag und für einen Thread ohne Anker._ _Why: ein Vorschlag
  auf die Blockart trägt **keine Marke**, nur das Attribut — eine Regel, die allein
  über Marken spricht, löschte beim Laden jede offene Blockart-Zeile und ließe
  zugleich verwaiste Attribute stehen._
- **C-7** Ein Speichervorgang shall Dokument, Threads, Nachrichten und
  Vorschlagszeilen in **einer** Datenbanktransaktion schreiben. _Verifiziert durch
  Test mit erzwungenem Fehler in der Mitte: nichts ist geschrieben._
- **C-8** Die Klartextprojektion shall Blockgrenzen als Trenner behandeln: `n`
  Textblöcke ergeben `n−1` Zeilenumbrüche; ein einzelner leerer Block projiziert
  auf `""`. _Verifiziert durch Beispiel-Tests._
- **C-9** Vorschlagsdarstellung shall nicht allein über Farbe erfolgen:
  Löschungen als `<del>` mit Durchstreichung, Einfügungen als `<ins>` mit
  Unterstreichung, eine vorgeschlagene Blockart über eine textliche Auszeichnung
  am Block, jeweils mit `aria-label`. _Verifiziert durch DOM-Test._
- **C-10** Jede Übernehmen-, Verwerfen-, Antwort- und Löschen-Aktion shall per
  Tastatur erreichbar sein, und der Fokus shall nach dem Entscheiden eines
  Vorschlags auf die nächste Karte wandern. _Verifiziert durch Test mit
  Tastaturnavigation._
- **C-11** Jeder Server-Endpunkt shall seine Eingabe validieren, obwohl es keine
  Authentifizierung gibt. _Verifiziert durch Test je Endpunkt mit fehlerhafter
  Nutzlast._
- **C-12** IF der Modellaufruf scheitert, in eine Zeitüberschreitung läuft oder
  eine unlesbare Antwort liefert, THEN shall das System Thread, Vorschläge und
  **den Bestand des Dokuments an Auszeichnungen** unverändert lassen und den
  Fehlschlag an der Karte zeigen; was der Redakteur währenddessen selbst getippt
  hat, bleibt ihm erhalten. _Verifiziert durch Test je Fall mit gefälschtem
  Modell: keine Nachricht, keine Zeile, keine Auszeichnung geschrieben, und ein
  während des Aufrufs getipptes Zeichen steht danach noch da._
- **C-13** WHILE kein `ANTHROPIC_API_KEY` gesetzt ist, shall die Anwendung
  vollständig bedienbar bleiben und allein die KI-Aktion als nicht eingerichtet
  melden. _Verifiziert durch Test mit leerer Umgebung und durch die
  Clean-Clone-Prüfung._
- **C-14** Das Repository shall keinen API-Schlüssel, kein Geheimnis und kein
  privates Token enthalten. _Verifiziert durch `git grep` auf die Schlüsselform
  vor der Abgabe und dadurch, dass `.env.local` nicht versioniert ist._
- **C-15** Auf einem frischen Clone shall ohne Docker und ohne Umgebungsvariable
  gelten: `npm install` erzeugt den Prisma-Client, `npx prisma migrate dev` legt
  die Datenbank an, `npx prisma db seed` spielt die Demo-Inhalte ein, `npm run dev`
  startet. Die `README.md` shall genau diese Befehle nennen. _Verifiziert durch
  eine dokumentierte Clean-Clone-Prüfung vor der Abgabe._ _Why: an diesem
  Arbeitsbaum nachgemessen. `/src/generated` ist nicht versioniert, es gibt keinen
  `postinstall`, und `@prisma/client` 7 bringt keinen mehr mit — ohne einen Haken
  am `npm install` findet `npm run dev` den Client nicht. Und `prisma migrate dev`
  führt in Prisma 7 **keinen** Seed mehr aus; der Seed-Läufer hängt allein an
  `prisma db seed`. Die frühere Fassung dieser Zusage nannte drei Befehle, die
  zusammen nachweislich nicht zu einer lauffähigen Anwendung führen._
- **C-16** Das Layout shall ab 1024 px Breite funktionieren. _Verifiziert durch
  Sichtprüfung bei 1024 px._
- **C-17** Die `README.md` shall zur Abgabe enthalten: Setup ohne Docker und ohne
  Umgebungsvariable, die bekannten Einschränkungen einschließlich der
  Ein-Block-Grenze aus C-18, und die von der Aufgabenstellung geforderten Notizen zur
  Nutzung agentischer Coding-Werkzeuge — welche Werkzeuge in welchen Phasen, wo
  ihre Vorschläge übernommen und wo sie verworfen wurden. _Verifiziert durch
  Sichtprüfung gegen diese Aufzählung vor der Abgabe._ _Why: die Aufgabenstellung nennt
  README, Tests, Demo-Daten und diese Notizen ausdrücklich als Liefergegenstände;
  ohne Constraint hat kein Ticket sie zu erfüllen._
- **C-18** Ein Vorschlag shall Text ausschließlich **innerhalb eines** Textblocks
  ändern. Ein Erstentwurf entsteht deshalb absatzweise: ein Wort markieren,
  kommentieren, fragen — die KI ersetzt es durch **einen** Absatz. _Verifiziert
  durch US-7.6 und die Invariantenprüfung zu C-4; als Einschränkung dokumentiert
  nach C-17._ _Why: Nutzerentscheidung. Die Alternative — ein Einfügevorschlag
  ohne Zitat über mehrere Absätze — bräuchte eine zweite Zielregel und bräche die
  Blockgrenzen-Invariante, an der die ganze Prüfmechanik hängt._
- **C-19** IF eine Bearbeitung einen Textblock **innerhalb des Bereichs eines
  offenen Vorschlags** teilen oder mit einem Nachbarblock verschmelzen würde,
  THEN shall das System sie ablehnen, das Dokument unverändert lassen und den
  Grund nennen. _Verifiziert durch Unit-Test gegen `EditorState`: Enter mitten in
  einen offenen `replace` lässt das Dokument unverändert, und die
  Invariantenprüfung bleibt still._ _Why: Enter ist Tippen, und US-1.3 erlaubt
  Tippen im Bereich eines Vorschlags ausdrücklich. Ein Umbruch dort verteilte die
  `deletion`-Marken auf den einen und die `insertion`-Marken auf den anderen Block
  — genau der Zustand, den C-4 verbietet und den die gebaute Prüffunktion als
  „Auszeichnungen liegen in N Blöcken" meldet. Keine andere Regel fängt ihn:
  C-1 greift nur in **eingefügten** Inhalt, ein Split fügt nichts ein; C-6 kennt
  nur Zeile-ohne-Auszeichnung und Auszeichnung-ohne-Zeile; und veraltet ist der
  Vorschlag nicht, weil sein Text sich nicht geändert hat._
- **C-20** Eine Übernehmen- oder Verwerfen-Transaktion shall **nicht in die
  Undo-Historie** aufgenommen werden (`addToHistory: false`). _Verifiziert durch
  Unit-Test: nach dem Übernehmen stellt Rückgängig die Marken nicht wieder her._
  _Why: das Non-goal „Kein Rückgängig nach dem Entscheiden" ist sonst bloß
  unausgesprochen. Ticket 04 nimmt Historien-Transaktionen ausdrücklich von der
  Markenbereinigung aus (`isHistoryTransaction`), damit Rückgängig ausgezeichneten
  Text zurückbringen darf — ohne diese Regel holte Ctrl-Z die Marken eines bereits
  entschiedenen Vorschlags zurück, während seine Zeile `accepted` bleibt, und im
  Text stünde ein Diff, den keine Karte mehr entscheiden kann. Die Ausnahme für
  die Historie bleibt nötig, sie gilt dann nur noch dem Tippen neben Marken._

## Preconditions

Diese Spec **löst `001-editor-und-vorschlaege.md` ab**. Jene bleibt als Dokument
liegen und ist als teilweise gebaut und überholt gekennzeichnet; wo beide etwas
sagen, gilt diese. Ihr `## Domain`-Abschnitt gilt als Domänenmodell weiter, mit
den Änderungen unten. Ihr ungebauter Ticketsatz `tickets/05`–`tickets/22`
ist gelöscht; `tickets/01`–`tickets/04` bleiben als Protokoll des Gebauten
liegen, und `/plan` nummeriert ab `05` weiter.

Gebaut, committet und grün (208 Tests). Diese Spec setzt darauf auf und
beschreibt sie nicht erneut:

- **Ticket 01** — Next.js 15, TypeScript, Tailwind v4, Prisma/SQLite, Tiptap 3
  (ADR-0001, ADR-0002). Die Gestaltungssprache als Tokens. Die geteilte
  Extension-Liste. Die Seedschicht als Mechanik ohne Inhalt.
- **Ticket 02** — Das `Draft`-Aggregat mit Titel, Zielformat und Dokumentfeld.
  Die Endpunktform: Server Actions als Controller mit Zod-Validierung am Rand.
  Kopfbereich und Editor-Route je Draft mit serverseitigem Laden.
- **Ticket 03** — Umbenennen und Löschen eines Drafts samt Kaskade.
- **Ticket 04** — Die vier Auszeichnungen `insertion`, `deletion`,
  `blockTypeChange`, `threadAnchor` mit Kennung, Wortlaut und Ausgangsblockart;
  das Plugin mit C-1 und C-2; die Invarianten-Prüffunktion zu C-4; und der Weg,
  einen vollständig bestückten `EditorState` ohne Browser zu bauen.

## Domain

Das Domänenmodell aus `001-editor-und-vorschlaege.md` gilt unverändert weiter,
mit den folgenden Änderungen.

### Ubiquitous language

- **Thread** — eine Karte in der Seitenleiste, **immer** an einer markierten
  Textstelle verankert. Entsteht dadurch, dass der Redakteur eine Stelle
  kommentiert. Ist entweder ein Gespräch mit der KI oder eine Notiz an sich
  selbst — der Unterschied liegt allein darin, ob „KI fragen" gedrückt wurde.
- **Quelle** — kein eigener Begriff und keine eigene Entität. Eine Quelle ist ein
  Thread, in dem nur der Redakteur geschrieben hat. _Why: gebraucht wird ein Ort für Quellen und Metadaten; die
  Seitenleiste ist dieser Bereich._
- **Vorschlagszeile** — die `Suggestion`-Zeile in der Datenbank, im Unterschied
  zu ihren **Auszeichnungen** im Dokument. `reconcile` (C-6) bringt beide in
  Einklang.
- **Auszeichnung** — Oberbegriff für die Marken `insertion`, `deletion`,
  `threadAnchor` **und** das `blockTypeChange`-Attribut. Ein Blockart-Vorschlag
  trägt als einziger keine Marke; wo eine Regel nur „Marke" sagt, übersieht sie ihn.
- **Festgeschriebener Text** — `committedText(doc)`: das Dokument ohne offene
  Einfügungen und mit offenen Löschungen, also der Text, wie er ohne die Vorschläge
  dasteht. Was Verwerfen und Löschen unangetastet lassen.
- **Markierte Stelle** — der Bereich, innerhalb dessen die KI ändern darf: die
  Spanne **von der ersten bis zur letzten `threadAnchor`-Marke** des Threads,
  einschließlich darin liegendem unmarkiertem Text. Dieselbe Erste-bis-letzte-Regel
  wie beim Wortlaut eines Vorschlags, und aus demselben Grund: C-1 nimmt getipptem
  Text die Ankermarke ab, sodass ein Anker im Regelbetrieb Löcher bekommt.
  Ihr **Text** ist ihre `committedText`-Projektion — dasselbe, was das Modell in
  US-6.1 sieht, damit ein zurückkommendes Zitat auf denselben Zeichen fußt wie die
  Vorlage. Sie darf über Blockgrenzen reichen (US-3.1); die Projektion setzt dort
  einen Zeilenumbruch (C-8), und ein Zitat, das einen enthält, ist nicht auflösbar
  (US-7.6). Verliert der Thread seine letzte Ankermarke, hat er **keine** markierte
  Stelle mehr (US-6.8, US-10.4).
- **Änderungsanweisung** (wire) — die Form, in der das Modell eine Änderung
  zurückgibt: entweder `{ type: "text", quote, replacement, reason }` oder
  `{ type: "block", quote, blockType, reason }`. **Nicht identisch mit
  `Vorschlagsart`**: `type` unterscheidet die Antwortform, `Vorschlagsart` bleibt
  wie bisher aus den erzeugten Marken abgeleitet.

_Entfällt: **impliziter Thread**. Es gibt nur noch verankerte Threads, weil jeder
Vorschlag in dem Thread entsteht, in dem die KI geantwortet hat. `Thread.kind`
entfällt damit ersatzlos._

_Entfällt: **Vorschlagen-Modus**. Damit auch **Bearbeiten-Modus** als
unterscheidender Begriff — es gibt nur noch „schreiben"._

### Work objects

- **Thread** — Entität am `Draft`. Trägt `quotedText` (der beim Anlegen
  verankerte Wortlaut) und den `threadAnchor` im Dokument. Kein `kind`, kein
  `resolved`. `quotedText` wird **einmal beim Anlegen** festgehalten und nie
  fortgeschrieben; er ist die Beschriftung der Karte, nicht die Grundlage einer
  Veralten-Erkennung — die misst allein `Suggestion` (US-9). _Why: der dritte Korb
  der Zustandstabelle aus Spec 001 — der Wert wird gebraucht, **nachdem** seine
  Auszeichnung verschwunden ist (US-10.4)._
- **Suggestion** — Entität am `Thread`, unverändert: `reason`, `status`, der
  Protokollschnappschuss beim Entscheiden, keine gespeicherte Position.
- **Message** — Entität am `Thread`, chronologisch, unveränderlich, mit
  `author: 'redakteur' | 'ki'`.

### Domain events

- **KI hat geantwortet** — eine Nachricht der KI und null bis mehrere
  Vorschlagszeilen entstehen, ihre Marken werden gesetzt, und alles zusammen wird
  in einer Transaktion geschrieben (C-7).
- **Thread gelöscht** — jeder offene Vorschlag des Threads wird verworfen, dann
  verschwinden Anker, Nachrichten und Zeilen. _Why: Verwerfen lässt den
  festgeschriebenen Text unberührt, deshalb kann Löschen kein Wort vernichten._
- **Anker verloren** — der Text unter dem `threadAnchor` wurde gelöscht; der
  Thread bleibt, zeigt seinen `quotedText` und rutscht ans Ende der Seitenleiste.

_Entfällt gegenüber Spec 001: das Ereignis **Vorschlag geändert**. Es hielt den
Wortlaut bei jeder Bearbeitung im Vorschlagen-Modus neu fest; den Modus gibt es
nicht mehr, und damit gibt es **keinen Weg, auf dem ein `quotedText` je
fortgeschrieben würde**. Er wird einmal beim Anlegen des Vorschlags festgehalten,
und die Veralten-Erkennung (US-9) misst folglich jede spätere Änderung des
Redakteurs — was genau die Absicht ist._

## User Stories

### Schreiben und Speichern

- **US-1 · As a** Redakteur, **I want to** im Editor schreiben und formatieren,
  **so that** der Text meiner bleibt.
  - **US-1.1** given einen geladenen Draft, when ich tippe, then ändert sich der
    Text unmittelbar und trägt keine Vorschlagsmarken.
  - **US-1.2** given einen Absatz, when ich ihn zu Überschrift 2 oder 3 mache,
    then gilt das sofort und ist kein Vorschlag.
  - **US-1.3** WHILE ein Vorschlag offen ist, shall Tippen innerhalb seines
    Bereichs erlaubt sein und unmarkierten Text erzeugen. **Ausgenommen ist der
    Absatzumbruch**: ein Umbruch innerhalb des Bereichs eines offenen Vorschlags
    wird abgelehnt (C-19). Außerhalb offener Vorschläge ist Enter unbeschränkt.
  - _Why: der Nutzer soll vor und nach Vorschlägen der KI selbst schreiben können. Das Sperren des Editors wäre erlaubt, ist aber nicht nötig —
    Ticket 04 hat die Marken bereits gegen Fremdeingaben abgesichert._

- **US-2 · As a** Redakteur, **I want to** dass mein Stand ohne eigenes Zutun
  erhalten bleibt, **so that** ein Reload nichts verliert.
  - **US-2.1** given ungespeicherte Änderungen, when das Textfeld den Fokus
    verliert, then ist der Stand geschrieben.
  - **US-2.2** given ungespeicherte Änderungen, when `visibilitychange` oder
    `beforeunload` feuert, then ist der Stand geschrieben.
  - **US-2.3** given ungespeicherte Änderungen, when ich „KI fragen" drücke, then
    wird der Stand vor dem Modellaufruf geschrieben.
  - **US-2.4** given einen gespeicherten Draft mit offenen Vorschlägen und
    Threads, when ich neu lade, then stehen Dokument, Marken, Threads,
    Nachrichten und Vorschlagszustände unverändert da.
  - **US-2.5** IF ein Speichervorgang scheitert, THEN shall das System es sagen
    und nicht so weitermachen, als sei gespeichert.
  - **US-2.6** given einen Vorschlag, when ich ihn übernehme oder verwerfe, then
    ist der neue Stand geschrieben, ohne dass ich den Editor berühre. _Why: nach
    C-10 wandert der Fokus auf die nächste Karte, das Textfeld verliert ihn also
    nie — ohne diesen Auslöser überstünde von mehreren Entscheidungen hintereinander
    keine einzige einen Reload, und US-2.4 wäre für sie falsch._
  - _Why: entprelltes Speichern während des Tippens ist bewusst zurückgestellt;
    diese Auslöser decken jeden Weg aus der Seite ab._

### Kommentieren

- **US-3 · As a** Redakteur, **I want to** eine Textstelle markieren und
  kommentieren, **so that** ich festhalten kann, was mir daran auffällt — und
  einen Ort habe, an dem ich die KI fragen kann.
  - _Depends on: US-1_
  - **US-3.1** given eine Auswahl im Text, when ich sie kommentiere, then entsteht
    ein Thread mit `threadAnchor` über der Auswahl, meiner Nachricht und dem
    verankerten `quotedText`.
  - **US-3.2** given eine leere Auswahl, when ich kommentieren will, then ist die
    Aktion nicht verfügbar.
  - **US-3.3** given eine Auswahl, die eine bestehende Ankermarke überschneidet,
    when ich kommentiere, then entsteht der Thread trotzdem; Anker dürfen
    einander überlappen.
  - _Why: Anker sind keine Vorschläge — C-4 gilt für Vorschlagsmarken, nicht für
    `threadAnchor`._

- **US-4 · As a** Redakteur, **I want to** in einem Thread weiterschreiben,
  **so that** aus einer Notiz ein Verlauf werden kann.
  - _Depends on: US-3_
  - **US-4.1** given einen Thread, when ich antworte, then hängt die Nachricht
    chronologisch hinten an und ist danach unveränderlich.

- **US-5 · As a** Redakteur, **I want to** einen Thread löschen, **so that** ich
  Erledigtes loswerde.
  - _Depends on: US-3, US-8_
  - **US-5.1** given einen Thread ohne offene Vorschläge, when ich ihn lösche,
    then verschwinden Karte, Nachrichten und Ankermarke, und der Text bleibt
    unverändert.
  - **US-5.2** given einen Thread mit offenen Vorschlägen, when ich ihn lösche,
    then wird jeder davon verworfen und der festgeschriebene Text ist derselbe
    wie vorher.
  - **US-5.3** Löschen fragt nicht nach. _Why: Löschen ist Verwerfen plus
    Aufräumen, und Verwerfen kann kein geschriebenes Wort vernichten — es entfernt
    nur nie festgeschriebenen Einfügetext und hebt Löschmarken auf._

### Die KI fragen

- **US-6 · As a** Redakteur, **I want to** die KI in einem Thread um Änderungen
  bitten, **so that** ich gezielten Rat zu genau dieser Stelle bekomme.
  - _Depends on: US-3, US-7_
  - **US-6.1** given einen Thread mit mindestens einer Nachricht, when ich „KI
    fragen" drücke, then bekommt das Modell das Zielformat, den Dokumenttext als
    `committedText`, die markierte Stelle, die Nachrichten dieses Threads und die
    Nachrichten aller anderen Threads des Drafts.
  - **US-6.2** given eine Antwort des Modells, when sie eintrifft, then steht sie
    als Nachricht mit `author: 'ki'` im Thread, und ihre Änderungsanweisungen sind
    zu Vorschlägen dieses Threads geworden.
  - **US-6.3** WHILE der Aufruf läuft, shall die Karte einen Wartezustand zeigen
    und ein zweites Drücken verhindern.
  - **US-6.4** given eine Änderungsanweisung, deren `quote` in der markierten
    Stelle nicht oder mehrfach vorkommt, when sie verarbeitet wird, then wird
    **nur diese** verworfen, der Thread sagt welche und warum, und die übrigen
    entstehen normal. Dasselbe gilt für jede andere Ablehnung aus US-7:
    Blockgrenze (US-7.6) und Überlappung (US-7.7).
  - **US-6.5** given eine Antwort ohne verwertbare Änderungsanweisung, when sie
    eintrifft, then steht die Nachricht dennoch im Thread und es entsteht kein
    Vorschlag.
  - **US-6.6** WHILE kein Schlüssel eingerichtet ist, shall „KI fragen" das sagen
    und keinen Aufruf versuchen.
  - **US-6.7** given einen bereits beantworteten Thread, when ich erneut schreibe
    und erneut frage, then läuft derselbe Weg noch einmal.
  - **US-6.8** WHILE ein Thread seinen Anker verloren hat (US-10.4), shall „KI
    fragen" nicht verfügbar sein und die Karte den Grund nennen. _Why: ohne Anker
    gibt es keine Stelle, innerhalb derer ein Zitat aufgelöst werden könnte; der
    Aufruf hätte kein Ziel._
  - _Why: die KI darf ausschließlich innerhalb der markierten Stelle ändern. Damit
    ist die Zuordnung Arithmetik statt Suche, und „Zitatauflösung" über das ganze
    Dokument entfällt._

- **US-7 · As a** Redakteur, **I want to** dass eine Änderungsanweisung zu genau
  den richtigen Marken wird, **so that** der Diff zeigt, was sich wirklich ändert.
  - **US-7.1** given `{ type: "text", quote, replacement }`, when Anweisung und
    Ersatz einen gemeinsamen Anfang oder ein gemeinsames Ende haben, then werden
    diese abgeschnitten, bevor Marken gesetzt werden.
  - **US-7.2** given eine Anweisung, deren Ersatz nach dem Abschneiden leer ist,
    then trägt der Vorschlag nur `deletion`-Marken und heißt `delete`.
  - **US-7.3** given eine Anweisung, deren Zitat nach dem Abschneiden leer ist,
    then trägt der Vorschlag nur `insertion`-Marken und heißt `insert`.
  - **US-7.4** given eine Anweisung, bei der beides bleibt, then trägt der
    Vorschlag beide Marken und heißt `replace`.
  - **US-7.5** given `{ type: "block", quote, blockType }`, when sie angewandt
    wird, then bekommt der Block, der das Zitat enthält, ein
    `blockTypeChange`-Attribut mit seiner heutigen Blockart als `from` und
    `blockType` als Ziel. Zielfähig ist nur ein Absatz oder eine Überschrift
    **auf oberster Ebene**; liegt der Block in einem Listenpunkt, wird die
    Anweisung verworfen wie eine nicht auflösbare (US-6.4). _Why: `BlockKind`
    kennt nur `paragraph`, `heading2` und `heading3` — für einen Listenpunkt gibt
    es keine Zielart, und die vorgeschlagene Listenstruktur ist Non-goal._
  - **US-7.6** given eine Anweisung, die über eine Blockgrenze reichen würde, when
    sie verarbeitet wird, then wird sie verworfen wie eine nicht auflösbare.
  - **US-7.7** given eine Anweisung, deren Bereich die **Auszeichnungen** eines
    bereits offenen Vorschlags überschneidet, when sie verarbeitet wird, then
    lehnt das **Modul** sie mit `overlaps-pending` ab, es entsteht keine
    Auszeichnung, und der Thread nennt sie unter den verworfenen Anweisungen
    (US-6.4). Für `{ type: "block" }` heißt das: **trägt der Zielblock bereits ein
    `blockTypeChange`-Attribut, wird abgelehnt.** _Why: ein Block hat für dieses
    Attribut genau einen Platz. Eine zweite Blockart-Anweisung überschriebe die
    erste, deren Zeile `pending` bliebe — der Vorschlag verschwände ohne Ereignis
    und ohne Statuswechsel, und die Invariantenprüfung kann das nicht sehen, weil
    im Dokument keine Spur zurückbleibt. Genau diesen Fall erklärt C-3 für
    unzulässig._
  - **US-7.8** given mehrere Anweisungen einer Antwort, when sie nacheinander
    angewandt werden, then wird jede gegen den Stand **nach** der vorigen geprüft,
    und nach der letzten meldet die Invariantenprüfung zu C-4 keinen Verstoß.
  - _Why zu US-7.7/US-7.8: die KI ist der einzige Erzeuger und kennt die bereits
    offenen Vorschläge nicht zuverlässig — sie kann zweimal dieselbe Stelle
    treffen, innerhalb **einer** Antwort wie über zwei Antworten hinweg. Ohne
    diese Ablehnung entsteht genau der Zustand, den C-4 verbietet, und die
    Übernehmen-Mechanik wüsste nicht mehr, welche Marken zu wem gehören._
  - _Why: ohne das Abschneiden wird jede Einfügung als Ersetzung dargestellt, und
    der Redakteur müsste die Löschung eines Wortes annehmen, das sich nicht
    ändert._

### Sehen und Entscheiden

- **US-8 · As a** Redakteur, **I want to** einen Vorschlag einzeln übernehmen oder
  verwerfen, **so that** ich die Kontrolle über jede Änderung behalte.
  - _Depends on: US-7_
  - **US-8.1** given einen offenen `replace`, when ich übernehme, then verschwindet
    der gelöschte Text, der eingefügte verliert seine Marke, und die Zeile steht
    als `accepted` samt Protokollschnappschuss.
  - **US-8.2** given einen offenen Vorschlag, when ich verwerfe, then ist der
    festgeschriebene Text derselbe wie vorher und die Zeile steht als `rejected`.
  - **US-8.3** given einen offenen `setBlockType`, when ich übernehme, then trägt
    der Block die Zielblockart und das Attribut ist fort.
  - **US-8.4** given mehrere offene Vorschläge, when ich einen entscheide, then
    bleiben die anderen unberührt und offen.
  - **US-8.5** given einen entschiedenen Vorschlag, when ich es erneut versuche,
    then wird es abgelehnt.

- **US-9 · As a** Redakteur, **I want to** dass ein Vorschlag auf inzwischen
  geänderten Text nicht angewendet werden kann, **so that** mein Text nicht durch
  eine überholte Änderung zerstört wird.
  - _Depends on: US-8_
  - **US-9.1** WHILE der Klartext des **ganzen Bereichs von der ersten bis zur
    letzten `deletion`-Marke** eines offenen Vorschlags — **einschließlich darin
    liegendem unmarkiertem Nutzertext** — nicht mehr seinem festgehaltenen
    Wortlaut entspricht, shall er als veraltet gelten, „Text geändert" zeigen und
    **nur noch verwerfbar** sein.
  - _Why: nicht die Verkettung der markierten Textknoten. Tippt der Redakteur ein
    Zeichen mitten in den Vorschlag, bleiben die markierten Knoten unverändert und
    ein Vergleich über sie meldete „unverändert" — das Übernehmen vernichtete dann
    seine Eingabe. ADR-0003 nennt genau das als die teuer erkaufte Regel, und das
    Domänenmodell aus Spec 001 definiert `quotedText` so._
  - **US-9.2** WHILE die Blockart eines offenen `setBlockType` nicht mehr seiner
    Ausgangsblockart entspricht, shall dasselbe gelten.
  - **US-9.3** given einen veralteten Vorschlag, when Übernehmen **im Modul**
    aufgerufen wird, then wird es abgelehnt — die Sperre ist nicht allein in der
    Oberfläche.
  - **US-9.4** WHILE eine offene Vorschlagszeile **keine** Auszeichnung mehr im
    Dokument hat — der Redakteur hat die Textstelle gelöscht —, shall sie als
    veraltet gelten und nur noch verwerfbar sein. _Why: sonst böte die Karte bis
    zum nächsten Laden ein Übernehmen an, das nichts zu übernehmen hat; `reconcile`
    (C-6) räumt sie erst beim Laden weg._
  - _Why: das ist die kritische Bedingung. Die Oberfläche allein genügt dafür nicht._

- **US-10 · As a** Redakteur, **I want to** Vorschläge im Text und in der
  Seitenleiste sehen, **so that** ich weiß, was zur Entscheidung ansteht.
  - _Depends on: US-7_
  - **US-10.1** given offene Vorschläge, when ich den Draft ansehe, then stehen
    Löschungen durchgestrichen und Einfügungen unterstrichen im Fließtext, jeweils
    mit `aria-label`.
  - **US-10.2** given einen offenen `setBlockType`, when ich den Draft ansehe,
    then ist die vorgeschlagene Blockart am Block erkennbar, ohne allein auf Farbe
    zu beruhen, und die Karte nennt den Übergang in Worten („Absatz →
    Überschrift 2").
  - **US-10.3** given einen Thread, when ich seine Karte ansehe, then zeigt sie
    den verankerten Wortlaut, den Verlauf und je Vorschlag dessen Begründung mit
    Übernehmen und Verwerfen.
  - **US-10.4** WHILE ein Thread seinen Anker verloren hat, shall seine Karte den
    gespeicherten `quotedText` mit dem Hinweis zeigen, dass die Stelle nicht mehr
    existiert, und ans Ende der Seitenleiste sortieren.
  - **US-10.5** given Threads mit Anker, when ich die Seitenleiste ansehe, then
    stehen sie in der Reihenfolge ihrer Position im Text; beginnen zwei Anker an
    derselben Position, entscheidet die Anlegereihenfolge. _Why: US-3.3 macht
    gleiche Anfangspositionen erreichbar, und ohne Stichentscheid hinge die
    Reihenfolge an der Aufzählung des Dokuments._

### Erster Eindruck

- **US-11 · As a** Prüfer, **I want to** nach dem Setup sofort etwas Sehenswertes
  vorfinden, **so that** ich den Kern beurteilen kann, ohne Inhalte anzulegen oder
  einen Schlüssel zu besorgen.
  - _Depends on: US-6, US-8, US-10_
  - **US-11.1** given einen frischen Clone nach `npx prisma migrate dev`, when ich
    die Startseite öffne, then steht dort ein Demo-Draft zu Stadtgrün, Straßenbäumen oder Parks.
  - **US-11.2** given den Demo-Draft, when ich ihn öffne, then enthält er
    mindestens einen Thread mit einer Frage des Redakteurs, einer Antwort der KI
    und mindestens drei offenen Vorschlägen, darunter je einer vom Typ `insert`,
    `delete` und `setBlockType`.
  - **US-11.3** given den Demo-Draft ohne gesetzten Schlüssel, when ich einen
    Vorschlag übernehme oder verwerfe, then funktioniert das vollständig.
  - **US-11.4** WHILE der Seed läuft, shall er die Vorschläge über dieselben
    Kommandos erzeugen wie die Anwendung. _Why: von Hand geschriebenes JSON kann
    Zustände erzeugen, die `reconcile` (C-6) beim Laden wieder wegräumt — der Seed
    wäre dann still wirkungslos._

- **US-12 · As a** Redakteur, **I want to** verständliche leere Zustände sehen,
  **so that** ich weiß, was ich als Nächstes tun kann.
  - **US-12.1** given keinen Draft, when ich die Startseite öffne, then erklärt
    ein leerer Zustand, was ein Draft ist, und bietet das Anlegen an.
  - **US-12.2** given einen Draft ohne Threads, when ich ihn öffne, then erklärt
    die Seitenleiste, dass man Text markiert und kommentiert, um zu beginnen.
  - **US-12.3** given einen Thread ohne KI-Antwort, when ich ihn ansehe, then ist
    „KI fragen" die sichtbar angebotene nächste Handlung.

## Design

Die Gestaltungssprache steht seit Ticket 01 und gilt unverändert: Papierton,
Newsreader für den Fließtext, Instrument Sans für die Oberfläche, der Entwurf in
`docs/design/editor-korrekturfahne.html`.

- **Editor-Seite** — zwei Spalten ab 1024 px: links der Fließtext im
  Korrekturfahnen-Bild, rechts die Seitenleiste. Der Kopfbereich aus Ticket 02
  bleibt, ohne Zeichenzähler.
- **Auswahl im Text** — eine kleine Aktion am Rand der Auswahl bietet
  „Kommentieren" an; sie ist die einzige Art, einen Thread zu beginnen.
- **Karte** — verankerter Wortlaut als Kopf, darunter der Verlauf, darunter je
  Vorschlag eine Zeile mit Begründung, Übernehmen und Verwerfen. „KI fragen" und
  „Löschen" stehen an der Karte. Der Wartezustand ersetzt „KI fragen", der
  Fehlschlag steht als Hinweis an derselben Stelle mit unverändertem Verlauf.
- **Veraltet** — die Karte trägt „Text geändert", Übernehmen ist gesperrt und als
  gesperrt erkennbar, Verwerfen bleibt.
- **Blockart-Vorschlag** — am Block eine textliche Auszeichnung der
  vorgeschlagenen Art, kein bloßer Farbwechsel (C-9).

## Implementation decisions

- **Der KI-Adapter ruft dieselben Kommandos wie jede andere Vorschlagsquelle.**
  Er übersetzt Änderungsanweisungen in Kommandoaufrufe und kennt weder Marken noch
  ProseMirror. _Why: ADR-0004 und der ganze Zuschnitt von Ticket 04 stehen darauf;
  außerdem sind die Kommandos ohne Modell prüfbar._
- **Das Modell antwortet in einer strukturierten Form**, validiert am Rand mit
  demselben Zod-Ansatz wie jeder Endpunkt (C-11). Eine Antwort, die dem Schema
  nicht genügt, ist ein Fehlschlag nach C-12 und schreibt nichts.
- **Ein Aufruf, kein Streaming.** _Why: ein strömender Verlauf kostet
  Oberflächenarbeit und zeigt dem Prüfer nichts, was die fertige Antwort nicht
  zeigt._
- **Das Zuordnen einer Änderungsanweisung bleibt in der markierten Stelle.** Das
  Zitat wird **allein dort** gesucht, nie im übrigen Dokument; kommt es dort nicht
  genau einmal vor, ist die Anweisung nicht auflösbar (US-6.4). Was es zu ändern
  gibt, ist danach reine Textarithmetik: gemeinsamen Anfang und gemeinsames Ende
  von Zitat und Ersatz abschneiden, den Rest als Bereich nehmen. Keine Heuristik,
  keine Ähnlichkeitssuche, kein Rateweg über das ganze Dokument.
- **`type` auf der Leitung ist nicht `Vorschlagsart`.** Die Antwortform braucht
  einen Unterscheider, weil eine Blockart-Änderung sich nicht als Zitat und Ersatz
  ausdrücken lässt; der entstandene Vorschlag heißt weiterhin nach seinen Marken.
- **Modell und Schlüssel** über das Vercel AI SDK (ADR-0001), `claude-opus-5` als
  Vorgabe, `AI_MODEL` überschreibt, `ANTHROPIC_API_KEY` aus `.env.local`
  (C-13, C-14).
- **Die Server Action ruft das Modell und schreibt nichts.** Sie gibt die am Rand
  validierten Änderungsanweisungen und den Antworttext zurück; **der Browser**
  löst jedes Zitat gegen den **lebenden** `EditorState` auf und ruft dieselben
  Kommandos wie jede andere Vorschlagsquelle. Erst danach schreibt **ein**
  Speichervorgang Dokument, Nachricht und Vorschlagszeilen in einer Transaktion
  (C-7). _Why: der Editor bleibt während des Aufrufs bedienbar — Sperren ist
  ausdrücklich abgelehnt. Würde der Server die Kommandos auf den vor dem Aufruf
  gespeicherten Schnappschuss anwenden und ein neues Dokument zurückgeben, wäre
  jede Eingabe seit dem Speichern entweder überschrieben oder der Schreibvorgang
  verworfen — und Undo-Historie und Schreibmarke des Redakteurs wären bei jeder
  KI-Antwort dahin. Löst der Browser gegen den lebenden Zustand auf, ist eine
  inzwischen weggetippte Stelle einfach eine nicht auflösbare Anweisung (US-6.4),
  und C-12 gilt geschenkt: scheitert der Aufruf, wurde nie etwas angewandt._
- **Zurückgestellter Ausweg, falls die Zeit nicht reicht:** die Aufgabenstellung erlaubt
  ausdrücklich, den Editor zu sperren, solange Vorschläge offen sind. Das machte
  US-9 gegenstandslos. Wir nehmen ihn nicht — Ticket 04 hat die teurere Antwort
  schon bezahlt, und Sperren beschädigte das bewertete Produktgefühl. Hier
  festgehalten, damit er nicht unter Druck neu hergeleitet werden muss.
