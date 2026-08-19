# Feature: Editor mit Vorschlagen-Modus, Kommentaren und Threads

> **Überholt — abgelöst durch [`002-vorschlaege-der-ki-im-thread.md`](002-vorschlaege-der-ki-im-thread.md).**
> Die Tickets 01–04 sind gegen diese Spec gebaut und grün; ihre `Satisfies`-Verweise
> zeigen auf die Nummerierung hier. Alles Weitere — Vorschlagen-Modus, Zeichenzähler,
> entprelltes Autospeichern, Erledigen und Wiederöffnen von Threads — ist unter der
> Abgabefrist gestrichen oder nach `IDEAS.md` gewandert. Ihr `## Domain`-Abschnitt gilt
> als Domänenmodell weiter. Wo beide etwas sagen, gilt Spec 002.

## Why

Die Aufgabenstellung bewertet einen Mechanismus: gezielte, einzeln entscheidbare Änderungsvorschläge auf einem Rich-Text-Dokument, sichtbar als Diff, bei denen ein veralteter Vorschlag **nicht falsch angewendet** wird. Ein erster Entwurf dieses Mechanismus ist an vier Prüfrunden gescheitert, weil er auf Papier entworfen wurde und sein einziger Aufrufer hypothetisch war.

Diese Spezifikation baut den Mechanismus mit einem **deterministischen Aufrufer**: dem Menschen. Wer im Vorschlagen-Modus tippt, ruft dieselben Modulkommandos auf, die später die KI aufruft. Übernehmen, Verwerfen, Veralten, Rückgängig, Persistenz — alles ist ohne Modellaufrufe testbar. Die KI kommt in Spec 002 als **zweiter** Aufrufer derselben Kommandos hinzu.

## Success criteria

- Ein Redakteur schreibt einen Draft, wechselt in den Vorschlagen-Modus, ändert Text, und die Änderung erscheint als Diff im Fließtext und als Karte in der Seitenleiste — einzeln übernehmbar und verwerfbar.
- Ändert der Redakteur im Bearbeiten-Modus den Wortlaut, auf den sich ein offener Vorschlag bezieht, meldet die Karte „Text geändert" und **Übernehmen ist gesperrt** — sowohl in der Oberfläche als auch im Modul. Das gilt für alle vier Vorschlagsarten.
- `committedText(doc)` ist die einzige Quelle für den Zeichenzähler; sie enthält nie den Text offener Einfügungen und immer den Text offener Löschungen.
- Nach `npm install && npx prisma migrate dev && npm run dev` steht auf einem frischen Clone ohne Docker und ohne API-Key ein Demo-Draft mit offenen Vorschlägen und einem Kommentar-Thread bereit.
- Dokument, Threads, Nachrichten und Vorschlagszustände überleben einen Reload unverändert.
- Jedes Verhalten aus US-8 bis US-13 ist als Aufruf eines benannten Modulkommandos gegen einen nackten `EditorState` prüfbar — ohne Browser, ohne React.

## Non-goals

- **Keine KI.** Kein Modellaufruf, kein API-Key, kein Chat, kein Dokument-Thread. Der Dokument-Thread aus ADR-0004 ist die KI-Oberfläche und entsteht mit Spec 002; ohne Gegenüber wäre er eine leere Chatfläche.
- **Kein Quellen- und Metadaten-Bereich** (Spec 003).
- **Kein Self-Check** der Vorschläge (von der Aufgabenstellung als Kür bezeichnet).
- **Keine vorgeschlagene Zeichenformatierung.** Fett und Kursiv sind im Vorschlagen-Modus gesperrt.
- **Keine vorgeschlagene Listenstruktur.** Aufzählung ist im Vorschlagen-Modus gesperrt; vorschlagbar sind nur die Blockarten Absatz, Überschrift 2 und Überschrift 3. _Why: eine Aufzählung ist ein umschließender Knoten, kein Attribut am Block — sie wäre eine Strukturoperation, die es hier nicht gibt._
- **Keine Vorschläge über Blockgrenzen hinweg.** Enter ist im Vorschlagen-Modus gesperrt.
- **Kein Export**, keine Bilder, Links, Tabellen oder Fußnoten.
- **Keine Authentifizierung, ein lokaler Nutzer, keine Mehrbenutzer- oder Echtzeitfunktionen.**
- **Keine mobile Ausarbeitung.** Desktop ab 1024 px Breite.
- **Kein dokumentweites „Alle übernehmen".** Sammelaktionen gibt es nur je Thread.

## Constraints

- **C-1** WHILE der Vorschlagen-Modus aktiv ist, shall das System eine Bearbeitung ablehnen, die zwei oder mehr offene Vorschläge **berührt** — berührt heißt: die Auswahl überschneidet ihre Marken, oder eine leere Auswahl grenzt unmittelbar an zwei verschiedene offene Vorschläge. Das Dokument bleibt unverändert und ein Hinweis erklärt den Grund. _Verifiziert durch Unit-Test gegen `EditorState`, beide Fälle._
- **C-2** IF eine Transaktion weder den Meta-Marker des Moduls noch den der Undo-Historie trägt, THEN shall das System alle `insertion`-, `deletion`- und `threadAnchor`-Marken sowie `blockTypeChange`-Attribute aus dem von ihr eingefügten Inhalt entfernen. _Verifiziert durch zwei Unit-Tests: Tippen im Bearbeiten-Modus mitten in einen markierten Bereich erzeugt unmarkierten Text; Rückgängig nach dem Übernehmen stellt die Marken wieder her._ _Why: ProseMirror lässt eingefügten Text Marken erben, unabhängig von `inclusive`. Die Ausnahme für die Historie ist nicht optional — Rückgängig fügt markierten Text über eine eigene Transaktion wieder ein, und ohne die Ausnahme wäre US-13.1 unerfüllbar._
- **C-3** IF Inhalt im Bearbeiten-Modus eingefügt wird (Paste), THEN shall das System Vorschlags- und Ankermarken sowie `blockTypeChange`-Attribute daraus entfernen. _Verifiziert durch Unit-Test gegen `transformPasted`._ _Why: sonst existiert eine `suggestionId` an zwei disjunkten Stellen und Übernehmen feuert an beiden._
- **C-4** Die Vorschlagsmarken shall `excludes: ''` und `inclusive: false` setzen. _Verifiziert durch Unit-Test: zwei `deletion`-Marken verschiedener Vorschläge über denselben Text löschen einander nicht._ _Why: ProseMirrors Vorgabe ist Exklusivität gleichartiger Marken — eine zweite `deletion` entfernt die erste still, ohne Ereignis und ohne Statuswechsel. Der Zustand ist im Vorschlagen-Modus unerreichbar (C-1), aber die Marke muss ihn aushalten, weil Spec 002 ihn erzeugen kann._
- **C-5** WHILE ein Vorschlag offen ist, shall gelten: seine Marken liegen in **genau einem** Textblock; sie bilden **einen** zusammenhängenden Bereich, dessen Inneres allein durch unmarkierten Nutzertext unterbrochen sein darf; und innerhalb dieses Bereichs liegen keine Marken eines anderen Vorschlags. Kein Zeichen trägt gleichzeitig `insertion` und `deletion`. _Verifiziert durch eine Invarianten-Prüffunktion, die die Mechanik-Tests nach jeder Operation aufrufen._ _Why: unmarkierter Nutzertext im Inneren ist ausdrücklich erlaubt und entsteht durch US-5.3 im Regelbetrieb; verboten sind nur zwei getrennte Bereiche, zwei Blöcke und Überlagerung._
- **C-6** Der Zeichenzähler shall ausschließlich `committedText(doc)` verwenden. _Verifiziert durch Unit-Test: bei offenen Vorschlägen stimmt der angezeigte Zähler mit `committedText(doc).length` überein._
- **C-7** Die Klartextprojektion shall Blockgrenzen als **Trenner** behandeln: `n` Textblöcke ergeben `n−1` Zeilenumbrüche; ein einzelner leerer Block projiziert auf `""`; verschachtelte Listenstruktur erzeugt keine zusätzlichen Grenzen. _Verifiziert durch Beispiel-Tests: `[„A", „", „B"] → "A\n\nB"`, `[„"] → ""`, Liste mit zwei Punkten → `"x\ny"`._
- **C-8** Das Editor-Schema shall aus **einer** geteilten Extension-Liste in einem Modul ohne `'use client'` abgeleitet werden, die Client, Server und Mechanik-Tests gemeinsam importieren. _Verifiziert dadurch, dass der serverseitige `reconcile` (C-9) und der Editor dieselbe Liste benutzen; Abweichung bricht die Tests._ _Why: Tiptap hat keine `schema`-Option und leitet aus den Extensions ab. Der Server braucht das Schema bereits in dieser Spec, nicht erst in 002._
- **C-9** `reconcile(docJSON, suggestions, threads)` shall beim Laden eines Drafts **auf dem Server und vor dem Erzeugen des Editors** laufen und dabei: offene Vorschlagszeilen ohne zugehörige Marken löschen, entschiedene Zeilen als Protokoll behalten, und Marken ohne zugehörige Zeile aus dem Dokument entfernen. _Verifiziert durch Test je Fall._ _Why: liefe er im Editor, wäre seine Änderung der erste Eintrag der Undo-Historie und würde den frisch geladenen Draft als ungespeichert markieren._
- **C-10** Ein Speichervorgang shall Dokument, Threads, Nachrichten und Vorschlagszeilen in **einer** Datenbanktransaktion schreiben. _Verifiziert durch Test mit erzwungenem Fehler in der Mitte: nichts ist geschrieben._
- **C-11** Vorschlagsdarstellung shall nicht allein über Farbe erfolgen: Löschungen als `<del>` mit Durchstreichung, Einfügungen als `<ins>` mit Unterstreichung, jeweils mit `aria-label`. _Verifiziert durch DOM-Test auf die erzeugten Elemente._
- **C-12** Jede Übernehmen-, Verwerfen- und Antwort-Aktion shall per Tastatur erreichbar sein, und der Fokus shall nach dem Entscheiden eines Vorschlags auf die nächste Karte wandern. _Verifiziert durch Test mit Tastaturnavigation._
- **C-13** Jeder Server-Endpunkt shall seine Eingabe validieren, obwohl es keine Authentifizierung gibt. _Verifiziert durch Test je Endpunkt mit fehlerhafter Nutzlast._ _Why: die Authentifizierungspflicht der Coding-Conventions ist hier bewusst ausgesetzt, die Validierungspflicht nicht._
- **C-14** Autospeichern shall entprellt erfolgen und bei `visibilitychange`/`beforeunload` sofort ausgelöst werden. Es shall **keinen** Einfluss auf die Gruppierung von Vorschlägen oder auf den festgehaltenen Wortlaut haben. _Verifiziert durch Test mit gefälschten Zeitgebern: dieselbe Eingabefolge ergibt mit und ohne zwischenzeitliches Speichern dasselbe Ergebnis._
- **C-15** `npm install`, `npx prisma migrate dev`, `npm run dev` shall auf einem frischen Clone ohne Docker und ohne Umgebungsvariablen laufen. _Verifiziert durch eine dokumentierte Clean-Clone-Prüfung vor der Abgabe._ _Why: `schema.prisma` hardcodet `file:./dev.db` und liest keine Variable, sonst scheitert Schritt zwei._
- **C-16** Das Layout shall ab 1024 px Breite funktionieren. Darunter darf es unausgearbeitet sein, aber nicht brechen. _Verifiziert durch Sichtprüfung bei 1024 px._

## Preconditions

Leeres Repository ohne Code. Alles Folgende entsteht neu:

- Next.js 15 (App Router), TypeScript, Tailwind v4, Prisma mit SQLite, Tiptap 3 auf ProseMirror (ADR-0001, ADR-0002).
- Vitest für Mechanik-Tests gegen `EditorState`, React Testing Library für die Oberfläche. Kein Playwright.
- Deutsch für Oberfläche, Demo-Inhalte, Fehlermeldungen und Dokumentation; Englisch für Code, Bezeichner und Commits.

## Domain

### Ubiquitous language

- **Draft** — ein Textentwurf mit Titel, Zielformat und genau einem Dokument. Aggregatwurzel.
- **Zielformat** — `LinkedIn-Post` oder `Redaktioneller Absatz`. Beim Anlegen gewählt, danach unveränderlich.
- **Bearbeiten-Modus** — der gewöhnliche Schreibmodus. Eingaben ändern den Text unmittelbar und tragen nie Vorschlagsmarken.
- **Vorschlagen-Modus** — Eingaben ändern den Text nicht, sondern rufen Vorschlagskommandos auf, die Marken setzen.
- **Vorschlag** (Suggestion) — eine einzeln entscheidbare Änderung, dargestellt als `insertion`- und/oder `deletion`-Marken bzw. als `blockTypeChange`-Attribut im Dokument. Hat keine gespeicherte Position.
- **Vorschlagsart** (`kind`) — `insert`, `delete`, `replace` oder `setBlockType`. **Abgeleitet aus den Marken**, nicht gespeichert: nur `insertion` → `insert`; nur `deletion` → `delete`; beide → `replace`; `blockTypeChange` → `setBlockType`.
- **Wortlaut** (`quotedText`) — bei `delete`/`replace` der Klartext des Bereichs **von der ersten bis zur letzten `deletion`-Marke** des Vorschlags, einschließlich darin liegendem unmarkiertem Text. Grundlage der Veralten-Erkennung.
- **Ausgangsblockart** (`from`) — bei `setBlockType` die Blockart zum Zeitpunkt des Vorschlags. Gegenstück zu `quotedText`.
- **Veraltet** — Zustand eines offenen Vorschlags, dessen Wortlaut bzw. Ausgangsblockart nicht mehr mit dem Dokument übereinstimmt. Er kann nur noch verworfen werden.
- **Thread** — eine Karte in der Seitenleiste. Entweder ein **Kommentar-Thread** (durch US-14 erzeugt, mit `threadAnchor` im Text) oder ein **impliziter Thread** (durch einen Vorschlag erzeugt, ohne eigenen Anker — seine Position ist die seines Vorschlags).
- **`committedText`** — die Projektion des Dokuments ohne offene Einfügungen und mit offenen Löschungen: der Text, wie er ohne die Vorschläge dasteht.
- **`proposedText`** — die Gegenprojektion: der Text, wie er mit allen offenen Vorschlägen aussähe. Nur für Vorschau.

_Deprecated: „Kommentar" als eigene Entität — ein Kommentar ist ein Thread ohne Vorschläge. „Chat" — kommt erst mit Spec 002._

### Roles

- **Redakteur** — der einzige Akteur. Schreibt, formatiert, schlägt vor, kommentiert, entscheidet, verwaltet Drafts. Keine Authentifizierung, keine Rechteabstufung.

### Work objects

- **Draft** *(Aggregatwurzel)* — Identität über Umbenennen und alle Dokumentänderungen hinweg. Erzwingt: sein Dokument ist die einzige Positionsquelle für alle Threads und Vorschläge darunter; Löschen löscht Threads, Nachrichten und Vorschläge mit.
- **Thread** — Entität am `Draft`, mit `kind: 'comment' | 'implicit'`, `resolved` und — nur bei `comment` — `quotedText`, dem beim Anlegen verankerten Wortlaut. _Why: nach Ankerverlust ist die Textstelle weg; ohne dieses Feld kann US-17.1 sie nicht mehr zeigen. `resolved` braucht keine Rücknahme durch Rückgängig, weil Erledigen den Anker stehen lässt (US-16.1)._
- **Message** — Entität am `Thread`, chronologisch, nach dem Anlegen unveränderlich.
- **Suggestion** — Entität am `Thread`. Trägt optionalen `reason`, `status: 'pending' | 'accepted' | 'rejected'` und — erst beim Entscheiden geschrieben — den Protokollschnappschuss aus Vorschlagsart und dem sie kennzeichnenden Text (US-11.6). **Keine Position; Wortlaut und Ausgangsblockart eines offenen Vorschlags stehen im Dokument**, an der `deletion`-Marke beziehungsweise am `blockTypeChange`-Attribut.
- **Document** — ProseMirror-JSON am `Draft`, trägt alle Marken. Nicht identisch mit dem Nutzertext; der ist `committedText(doc)`.

### Zustandshaltung

Jeder Zustand dieses Features gehört in genau einen von drei Körben. Die Zuordnung ist keine Umsetzungsfrage: Kommandos sind ProseMirror-Transaktionen, und Rückgängig bewegt das Dokument. Was mitwandern muss und nicht im Dokument liegt, wandert nicht mit.

| Korb | Regel | Was hineingehört |
|---|---|---|
| **Im Dokument** | Die Undo-Historie führt es kostenlos mit. | Position und Vorhandensein jedes Vorschlags, sein Wortlaut (an der `deletion`-Marke), seine Ausgangsblockart (am `blockTypeChange`-Attribut), der Thread-Anker. Daraus abgeleitet: Vorschlagsart und offen/entschieden. |
| **Daneben, ohne Rücknahme** | Wird nach dem Schreiben nicht mehr verändert, also gibt es nichts zurückzunehmen. | Begründung, Nachrichten, `resolved`, der Protokollschnappschuss eines entschiedenen Vorschlags. |
| **Daneben, muss überleben** | Der Wert wird gebraucht, **nachdem** seine Auszeichnung verschwunden ist. | `Thread.quotedText` — der verankerte Wortlaut, den US-17.1 nach dem Löschen der Textstelle noch zeigt. |

_Why: der Vorentwurf ist an genau dieser Sortierung gescheitert, und zwei Prüfrunden am Ticketsatz fanden denselben Fehler danach in immer neuen Feldern wieder. Ein Wert, der beim Rückgängig zurückwandern muss und im zweiten Korb liegt, meldet einen Vorschlag als veraltet, den der Nutzer gerade selbst schreibt. Ein Wert, der seine Auszeichnung überleben muss und im ersten Korb liegt, ist weg, wenn er gebraucht wird. Bei jedem neuen Feld ist zuerst diese Tabelle zu befragen._

### Domain events

- **Vorschlag geändert** — jede Bearbeitung im Vorschlagen-Modus, die die Marken eines Vorschlags verändert, hält seinen Wortlaut bzw. seine Ausgangsblockart **neu** fest. Die Veralten-Erkennung misst damit ausschließlich Änderungen aus dem Bearbeiten-Modus.
- **Vorschlag entschieden** — die Marken verschwinden aus dem Dokument, die Zeile bleibt als Protokoll. Ein impliziter Thread ohne Nachrichten verschwindet dabei aus der Seitenleiste.
- **Anker verloren** — der Text unter dem `threadAnchor` eines **Kommentar-Threads** wurde gelöscht; der Thread bleibt bestehen, zeigt seinen `quotedText` und rutscht ans Ende der Seitenleiste. Implizite Threads kennen dieses Ereignis nicht.
- **Draft geladen** — `reconcile` gleicht Vorschlagszeilen und Marken ab (C-9), bevor der Editor entsteht.

## User Stories

### Draft-Verwaltung

- **US-1 · As a** Redakteur, **I want to** meine Drafts auf einer Startseite sehen, **so that** ich dort weitermachen kann, wo ich aufgehört habe.
  - **US-1.1** given mindestens ein Draft existiert, when ich die Startseite öffne, then sehe ich je Draft Titel, Zielformat und den Zeitpunkt der letzten Änderung als relative Angabe („vor 2 Stunden"), absteigend nach letzter Änderung sortiert.
  - **US-1.2** given kein Draft existiert, when ich die Startseite öffne, then sehe ich einen Empty State, der erklärt was ein Draft ist, und eine primäre Aktion „Neuer Draft".
  - **US-1.3** given ich wähle einen Draft, when die Seite geladen ist, then steht der Editor mit Dokument, Threads und Vorschlägen dieses Drafts.

- **US-2 · As a** Redakteur, **I want to** einen Draft mit Zielformat anlegen, **so that** Zeichenzähler und späterer KI-Kontext wissen, wofür der Text gedacht ist.
  - _Depends on: US-1 — die Startseite ist der Einstiegspunkt._
  - **US-2.1** given ich wähle „Neuer Draft", when ich Titel und Zielformat angebe und bestätige, then wird ein leerer Draft angelegt und sein Editor geöffnet.
  - **US-2.2** given der Titel ist leer oder nur Leerraum, when ich bestätige, then wird das Anlegen mit einer Meldung am Feld blockiert.
  - **US-2.3** WHILE ein Draft existiert, shall sein Zielformat unveränderlich sein — es gibt keine Bedienfläche, es zu ändern.

- **US-3 · As a** Redakteur, **I want to** einen Draft umbenennen, **so that** die Liste verständlich bleibt.
  - **US-3.1** given ein geöffneter Draft, when ich den Titel im Kopfbereich ändere und das Feld verlasse, then ist der Titel gespeichert und erscheint so in der Liste.
  - **US-3.2** given ich lösche den Titel vollständig oder lasse nur Leerraum stehen, when ich das Feld verlasse, then wird der vorherige Titel wiederhergestellt und ein Hinweis gezeigt.

- **US-4 · As a** Redakteur, **I want to** einen Draft löschen, **so that** ich Verworfenes loswerde.
  - **US-4.1** given ein Draft, when ich „Löschen" wähle, then werde ich unter Nennung des Titels um Bestätigung gebeten, bevor etwas passiert.
  - **US-4.2** given ich bestätige, when der Vorgang abschließt, then sind Draft, Threads, Nachrichten und Vorschläge entfernt und ich stehe auf der Startseite.
  - _Why: Löschen ist unwiderruflich — es gibt keine Versionshistorie._

### Schreiben und Speichern

- **US-5 · As a** Redakteur, **I want to** im Bearbeiten-Modus schreiben und formatieren, **so that** der Text meiner bleibt.
  - _Depends on: US-2._
  - **US-5.1** given der Bearbeiten-Modus, when ich tippe, then erscheint der Text unmittelbar und trägt keine Vorschlagsmarke.
  - **US-5.2** given ich markiere Text, when ich Fett, Kursiv, Überschrift 2, Überschrift 3 oder Aufzählung anwende, then wird die Formatierung übernommen und persistiert.
  - **US-5.3** given der Bearbeiten-Modus und ein offener Vorschlag, when ich **innerhalb** seines markierten Bereichs tippe, then trägt mein Text keine Vorschlagsmarke und zählt zu `committedText`.
  - _Why: das ist die Falle, die im Vorentwurf am teuersten war — geerbte Marken machen eigenen Text unsichtbar oder löschen ihn beim Übernehmen mit._
  - **US-5.4** given ein leerer Draft, when der Editor öffnet, then sehe ich einen Empty State im Textbereich, der zum Schreiben auffordert.

- **US-6 · As a** Redakteur, **I want to** dass mein Stand ohne Zutun erhalten bleibt, **so that** ich nichts verliere.
  - _Depends on: US-5._
  - **US-6.1** given Änderungen am Dokument, an Threads, Nachrichten oder Vorschlägen, when ich eine kurze Zeit nichts tue, then wird der gesamte Stand in einem Vorgang gespeichert und der Kopfbereich zeigt „Gespeichert".
  - **US-6.2** given ein ausstehender Speichervorgang, when ich die Seite verlasse oder neu lade, then wird er vorher ausgelöst.
  - **US-6.3** given ein Draft mit offenen Vorschlägen und Threads, when ich neu lade, then stehen Text, Diff-Darstellung, Thread-Karten, Nachrichten und Vorschlagszustände genau wie vorher — einschließlich „Text geändert".
  - **US-6.4** given eine offene Vorschlagszeile ohne zugehörige Marken im geladenen Dokument, when der Draft geladen wird, then wird die Zeile gelöscht; given entschiedene Zeilen, then bleiben sie als Protokoll; given Marken ohne Zeile, then werden diese Marken aus dem Dokument entfernt.
  - **US-6.5** given ein frisch geladener Draft, when ich nichts tue, then wird **nicht** gespeichert und der Kopfbereich zeigt keinen ungespeicherten Zustand; und ein sofortiges Rückgängig bewirkt nichts.
  - _Why: `reconcile` verändert das Dokument. Liefe es im Editor, wäre die Änderung der erste Eintrag der Undo-Historie und der Draft wäre nach dem Laden ungespeichert._

- **US-20 · As a** Redakteur, **I want to** merken, wenn nicht gespeichert wurde, **so that** ich nicht im Vertrauen auf einen falschen Zustand weiterarbeite.
  - _Depends on: US-6._
  - **US-20.1** given ein fehlgeschlagener Speichervorgang, when der Fehler auftritt, then zeigt der Kopfbereich dauerhaft „Nicht gespeichert" mit einer Aktion „Erneut versuchen", und der Text bleibt im Editor erhalten.
  - **US-20.2** given der erneute Versuch gelingt, when er abschließt, then wechselt die Anzeige zurück auf „Gespeichert".

### Vorschlagen

- **US-7 · As a** Redakteur, **I want to** zwischen Bearbeiten und Vorschlagen umschalten, **so that** ich entscheide, ob eine Änderung sofort gilt oder erst vorgeschlagen wird.
  - _Depends on: US-5._
  - **US-7.1** given ein geöffneter Draft, when ich den Umschalter betätige, then wechselt der Modus sichtbar und die Werkzeugleiste zeigt an, welcher aktiv ist.
  - **US-7.2** WHILE der Vorschlagen-Modus aktiv ist, shall Fett, Kursiv und Aufzählung gesperrt sein und beim Zeigen erklären, warum.
  - **US-7.3** WHILE der Vorschlagen-Modus aktiv ist, shall die Eingabetaste keinen Absatzumbruch erzeugen, und ein Hinweis shall dies erklären.
  - _Why: Blockstruktur als Vorschlag ist in `IDEAS.md` zurückgestellt; die Ein-Block-Regel hält die Klartextprojektion eindeutig._
  - **US-7.4** given offene Vorschläge, when ich den Modus wechsle, then bleiben sie unverändert bestehen.
  - **US-7.5** given ich lade die Seite neu, when der Editor öffnet, then steht der Bearbeiten-Modus.

- **US-8 · As a** Redakteur, **I want to** Text vorschlagsweise ändern, **so that** die Änderung erst nach einer Entscheidung gilt.
  - _Depends on: US-7 — und führt die Thread-Entität und die Seitenleiste ein, auf denen US-10 und US-14 aufbauen._
  - **US-8.1** given der Vorschlagen-Modus, when ich an einer Stelle tippe, then erscheint der Text als `insertion`-Auszeichnung, ein Vorschlag der Art `insert` entsteht samt implizitem Thread, und `committedText` enthält diesen Text **nicht**.
  - **US-8.2** given der Vorschlagen-Modus, when ich Text markiere und Entfernen oder Rücktaste drücke, then bleibt der unmarkierte Teil der Auswahl sichtbar und erhält eine `deletion`-Auszeichnung, ein Vorschlag der Art `delete` entsteht, und `committedText` enthält diesen Text **weiterhin**.
  - **US-8.3** given der Vorschlagen-Modus, when ich Text markiere und darüber tippe, then entstehen eine `deletion` auf dem alten und eine unmittelbar anschließende `insertion` mit dem neuen Text unter **einer** `suggestionId`; die abgeleitete Art ist `replace`.
  - **US-8.4** given ein offener Vorschlag, when ich im Vorschlagen-Modus unmittelbar an seinen Bereich angrenzend oder innerhalb davon tippe oder lösche, then wird **dieser** Vorschlag erweitert und sein Wortlaut neu festgehalten; es entsteht kein zweiter, überlappender Vorschlag.
  - _Why: dadurch kann aus dem Vorschlagen-Modus keine Überlappung entstehen. Die Ablehnung `overlaps-pending` bleibt für den KI-Aufrufer aus Spec 002 im Modul, wird hier aber nie ausgelöst. Die Gruppierung hängt allein an der Position, nicht an Zeit oder Speichervorgängen (C-14)._
  - **US-8.5** given ich tippe im Vorschlagen-Modus an einer Stelle, die keinen offenen Vorschlag berührt oder angrenzt, then entsteht ein neuer Vorschlag mit eigenem implizitem Thread.
  - **US-8.6** given eine Auswahl oder Einfügemarke, die zwei oder mehr offene Vorschläge berührt, when ich tippe oder lösche, then bleibt das Dokument unverändert und ein Hinweis erklärt, dass ich die betroffenen Vorschläge zuerst entscheiden muss.
  - **US-8.7** given der Vorschlagen-Modus, when ich einen Bereich lösche, der eigenen `insertion`-Text enthält, then wird dieser Text tatsächlich entfernt und der übrige, unmarkierte Teil erhält eine `deletion`; kein Zeichen trägt danach beide Marken.
  - **US-8.8** given ein Vorschlag verliert auf diesem Weg alle seine Marken, when die Bearbeitung abgeschlossen ist, then verschwindet er samt seinem impliziten Thread; verliert er nur einen Teil, then folgt seine Art der abgeleiteten Regel (ein `replace` ohne `insertion` wird zu `delete`).
  - **US-8.9** given der Vorschlagen-Modus, when ich Rücktaste über `deletion`-Text drücke, then passiert nichts außer dass der Cursor sich bewegt.
  - **US-8.10** given meine Bearbeitung liegt vollständig im Anker eines offenen Kommentar-Threads, when ein Vorschlag entsteht, then gehört er zu **diesem** Thread statt zu einem neuen impliziten.
  - _Why: erst kommentieren, dann die Änderung dazu vorschlagen, ist der natürliche Ablauf — und es ist der einzige Weg, auf dem in dieser Spec ein Thread mehr als einen Vorschlag trägt (US-18)._
  - **US-8.11** given der Vorschlagen-Modus, when ich Inhalt einfüge (Paste), then wird dessen Klartext als `insertion` vorgeschlagen und enthaltene Absatzumbrüche werden zu Leerzeichen. _Why: Absatzumbrüche sind im Vorschlagen-Modus gesperrt (US-7.3); ein Paste darf diese Sperre nicht umgehen._

- **US-9 · As a** Redakteur, **I want to** eine Blockart vorschlagsweise ändern, **so that** auch Struktur einzeln entscheidbar bleibt.
  - _Depends on: US-8._
  - **US-9.1** given der Vorschlagen-Modus und die Einfügemarke in genau einem Block, when ich Absatz, Überschrift 2 oder Überschrift 3 wähle, then bleibt die dargestellte Blockart zunächst unverändert, der Block erhält ein `blockTypeChange`-Attribut mit `from` (aktuelle Art) und `to`, und ein Vorschlag der Art `setBlockType` entsteht.
  - **US-9.2** given die Auswahl erstreckt sich über mehr als einen Block, when ich eine Blockart wähle, then ist die Aktion nicht verfügbar und erklärt beim Zeigen, warum.
  - **US-9.3** given ein Block mit offenem `blockTypeChange`, when ich eine weitere Blockart vorschlage, then ersetzt der neue Vorschlag den vorherigen, statt sich mit ihm zu überlagern.
  - **US-9.4** given ein Block mit offenem `blockTypeChange`, when ich seine Blockart im **Bearbeiten-Modus** selbst ändere, then bleibt das Attribut erhalten und der Vorschlag gilt als veraltet (US-12.2). _Why: ProseMirrors `setBlockType` baut den Zielknoten aus den übergebenen Attributen und verwirft die übrigen. Ohne ausdrückliche Erhaltung verschwindet der Vorschlag lautlos, statt sich zu sperren — der eine Fall, in dem die zentrale Zusage der Aufgabenstellung stillschweigend bräche._

- **US-10 · As a** Redakteur, **I want to** offene Vorschläge im Text und in der Seitenleiste sehen, **so that** ich weiß, was zur Entscheidung ansteht.
  - _Depends on: US-8._
  - **US-10.1** given offene Vorschläge, when ich den Draft betrachte, then sind Löschungen als `<del>` durchgestrichen und Einfügungen als `<ins>` unterstrichen dargestellt — nicht allein über Farbe.
  - **US-10.2** given offene Vorschläge, when ich die Seitenleiste betrachte, then steht je Thread eine Karte in Dokumentreihenfolge mit Vorschlagsart, zitiertem Wortlaut, Diff und Aktionen.
  - **US-10.3** given ein Block enthält einen offenen Vorschlag, when ich den Text betrachte, then trägt dieser Block eine Änderungsmarke in der linken Rinne.
  - _Why: bei mehr Threads als Bildschirmhöhe ist sonst nicht erkennbar, welche Absätze überhaupt betroffen sind._
  - **US-10.4** given ich wähle eine Karte in der Seitenleiste, when die Auswahl wechselt, then wird die zugehörige Stelle im Text hervorgehoben und ins Bild gescrollt; und umgekehrt, wenn ich die Stelle im Text wähle.
  - **US-10.5** given keine Threads und keine Vorschläge, when ich die Seitenleiste betrachte, then sehe ich einen Empty State, der erklärt, wie Kommentare und Vorschläge entstehen.

### Entscheiden

- **US-11 · As a** Redakteur, **I want to** einen Vorschlag einzeln übernehmen oder verwerfen, **so that** ich die Kontrolle über jede Änderung behalte.
  - _Depends on: US-10._
  - **US-11.1** given ein offener Vorschlag mit `insertion`, when ich „Übernehmen" wähle, then bleibt der markierte Text und die Marke verschwindet; `committedText` enthält ihn nun.
  - **US-11.2** given ein offener Vorschlag mit `insertion`, when ich „Verwerfen" wähle, then wird **nur der `insertion`-markierte Text** gelöscht; unmarkierter Text innerhalb des Bereichs bleibt unangetastet.
  - **US-11.3** given ein offener Vorschlag mit `deletion`, when ich „Übernehmen" wähle, then wird **nur der `deletion`-markierte Text** gelöscht; unmarkierter Text innerhalb des Bereichs bleibt unangetastet.
  - _Why: US-5.3 lässt eigenen, unmarkierten Nutzertext im Inneren eines Vorschlags entstehen. Eine Operation auf dem gesamten Bereich statt auf den Marken würde diesen Text vernichten — genau die Fehlerklasse, die die Aufgabenstellung prüft._
  - **US-11.4** given ein offener Vorschlag mit `deletion`, when ich „Verwerfen" wähle, then bleibt der Text und die Marke verschwindet.
  - **US-11.5** given ein `setBlockType`-Vorschlag, when ich übernehme, then hat der Block die Art aus `to` und das Attribut ist entfernt; when ich verwerfe, then behält der Block die Art, die er aktuell hat, und das Attribut ist entfernt.
  - **US-11.6** given ein entschiedener Vorschlag in einem Thread **mit** Nachrichten, when ich die Karte betrachte, then steht er dort als Protokoll mit „Übernommen" bzw. „Verworfen", mit seiner Vorschlagsart und dem sie kennzeichnenden Text — gelöschter Wortlaut, eingefügter Text oder Ausgangs- und Zielblockart —, und ohne Aktionen.
  - _Why: ein entschiedener Vorschlag trägt keine Auszeichnungen mehr, also sind Art und Wortlaut aus dem Dokument nicht mehr ableitbar. Die Entscheidung hält beide an der Zeile fest. Der Wert braucht keine Rücknahme: taucht der Vorschlag durch Rückgängig wieder auf, gewinnt die Ableitung aus dem Dokument._
  - **US-11.7** given ein impliziter Thread ohne Nachrichten, when sein letzter Vorschlag entschieden ist, then verschwindet die Karte aus der Seitenleiste.
  - _Why: so verhält sich eine Vorschlagskarte in Google Docs. Ein Protokolleintrag zu einem Vorschlag, den niemand kommentiert hat, wäre Aufräumarbeit ohne Nutzen._
  - **US-11.8** given ich entscheide einen Vorschlag per Tastatur, when die Aktion ausgeführt ist, then liegt der Fokus auf der nächsten offenen Karte.

- **US-12 · As a** Redakteur, **I want to** dass ein Vorschlag auf inzwischen geänderten Text nicht angewendet werden kann, **so that** mein Text nicht durch eine überholte Änderung zerstört wird.
  - _Depends on: US-11._
  - **US-12.1** given ein offener Vorschlag mit `deletion`, when ich im Bearbeiten-Modus **innerhalb oder an** dem Bereich zwischen seiner ersten und letzten `deletion`-Marke Text ändere, einfüge oder lösche, so dass der Klartext dieses Bereichs nicht mehr dem festgehaltenen Wortlaut entspricht, then meldet die Karte „Text geändert", zeigt den ursprünglichen Wortlaut, und **„Übernehmen" ist gesperrt**; nur „Verwerfen" bleibt.
  - _Why: der Vergleich läuft über den **ganzen Bereich**, nicht über die Verkettung der markierten Textknoten. Sonst bliebe „Park|-|betreiber" — der Nutzer tippt einen Bindestrich mitten hinein — als unverändert gelesen, und das Übernehmen würde seine Eingabe vernichten. Das ist der Fall, an dem die zentrale Zusage der Aufgabenstellung hängt._
  - **US-12.2** given ein offener `setBlockType`-Vorschlag, when die aktuelle Blockart des Blocks nicht mehr `from` entspricht, then gilt derselbe Zustand „Blockart geändert" mit gesperrtem Übernehmen.
  - _Why: ohne `from` wäre `setBlockType` die einzige Art, die nie veralten kann — und die Demo-Inhalte enthalten genau so einen Vorschlag._
  - **US-12.3** WHILE ein Vorschlag als veraltet gilt, shall auch ein programmatischer Aufruf von `acceptSuggestion` ihn ablehnen und einen Fehlschlag zurückgeben, statt ihn anzuwenden.
  - _Why: die Sperre darf nicht nur eine deaktivierte Schaltfläche sein — sie ist die eine harte Korrektheitszusage der Aufgabenstellung und gehört ins Modul._
  - **US-12.4** given ein offener Vorschlag, when ich den gesamten Text unter seinen Marken lösche, then verschwindet er aus der Seitenleiste, und seine Zeile wird beim nächsten Laden entfernt (US-6.4).
  - **US-12.5** WHILE ein Vorschlag die abgeleitete Art `insert` hat, shall er nie als veraltet gelten. _Why: der Text unter der Marke **ist** der Vorschlag; ihn zu bearbeiten heißt, den eigenen Vorschlag zu ändern, nicht ihn zu überholen._
  - **US-12.6** given ich erweitere einen bestehenden Vorschlag im Vorschlagen-Modus (US-8.4), when die Bearbeitung abgeschlossen ist, then ist sein Wortlaut neu festgehalten und er gilt **nicht** als veraltet.
  - _Why: sonst sperrt sich ein Vorschlag beim Weiterbearbeiten durch seinen eigenen Urheber selbst._

- **US-13 · As a** Redakteur, **I want to** eine Entscheidung mit Rückgängig zurücknehmen, **so that** ein Fehlklick nicht endgültig ist.
  - _Depends on: US-11, US-6 — die Statusableitung aus den Marken trägt die Wiederherstellung._
  - **US-13.1** given ich habe einen Vorschlag übernommen oder verworfen, when ich Rückgängig auslöse, then sind sowohl der Text als auch die Marken wiederhergestellt und die Karte zeigt den Vorschlag wieder als offen.
  - **US-13.3** WHILE der Fokus in der Seitenleiste liegt und **nicht in einem Texteingabefeld**, shall Rückgängig denselben Schritt zurücknehmen wie im Textbereich. Titelfeld und Antwortfeld behalten ihr eigenes Rückgängig. _Why: C-12 setzt den Fokus nach dem Entscheiden auf die nächste Karte, und die Undo-Historie des Editors hört nur im Textbereich zu. Ohne diese Zusage ist Rückgängig genau auf dem Weg unerreichbar, für den US-13 existiert — dem Fehlklick._
  - **US-13.2** WHILE der Status eines Vorschlags angezeigt wird, shall er aus dem Vorhandensein seiner Marken abgeleitet werden; der gespeicherte Status ist Protokoll, nicht Steuergröße.
  - _Why: der Vorentwurf hat die Asymmetrie „Text zurück, Status bleibt entschieden" als bekannte Einschränkung dokumentiert. Aus der Ableitung folgt die kohärente Variante kostenlos._

### Threads und Kommentare

- **US-14 · As a** Redakteur, **I want to** eine Textstelle kommentieren, **so that** ich festhalten kann, was mir daran auffällt.
  - _Depends on: US-8 — die Thread-Entität und die Seitenleiste entstehen dort._
  - **US-14.1** given ich markiere Text, when ich „Kommentieren" wähle und einen nicht leeren Text abschicke, then entsteht ein Kommentar-Thread mit `threadAnchor` auf der Markierung, mit dem markierten Wortlaut als `quotedText` und mit meiner Nachricht.
  - **US-14.2** given eine leere Auswahl oder eine Auswahl über eine Blockgrenze hinweg, when ich „Kommentieren" wähle, then ist die Aktion nicht verfügbar und erklärt beim Zeigen, warum.
  - **US-14.3** given eine kommentierte Stelle, when ich den Text betrachte, then ist sie sichtbar als Anker markiert.

- **US-15 · As a** Redakteur, **I want to** in einem Thread weiterschreiben, **so that** eine Notiz zu einem Verlauf werden kann.
  - _Depends on: US-14._
  - **US-15.1** given ein offener Thread, when ich eine nicht leere Nachricht abschicke, then erscheint sie am Ende des Verlaufs mit Zeitpunkt.
  - **US-15.2** given ein leeres oder nur aus Leerraum bestehendes Eingabefeld, when ich abschicke, then passiert nichts.
  - _Why: der Verlauf ist in Spec 002 die Fläche, auf der die KI antwortet und ihre Begründung ablegt — deshalb entsteht er hier vollständig, obwohl er ohne KI nur Notizen trägt._

- **US-16 · As a** Redakteur, **I want to** einen Thread erledigen und wieder öffnen, **so that** die Seitenleiste nicht zuwächst.
  - _Depends on: US-14, US-11 — Erledigen verwirft offene Vorschläge._
  - **US-16.1** given ein offener Kommentar-Thread, when ich „Erledigt" wähle, then werden seine offenen Vorschläge verworfen und er verschwindet aus der Standardansicht der Seitenleiste. **Sein Anker bleibt im Dokument** und wird nur nicht mehr hervorgehoben.
  - _Why: den Anker beim Erledigen zu entfernen war die teuerste Zeile der ersten Fassung. Er ließe sich beim Wiederöffnen nicht zurückholen — keine Position lebt außerhalb des Dokuments —, jeder wieder geöffnete Thread meldete „Textstelle gelöscht", obwohl sein Text unverändert dasteht, und das Erledigt-Kennzeichen bräuchte eine Rücknahme durch Rückgängig, die es nicht haben kann. Bleibt der Anker stehen, ist Erledigen eine reine Zustandsangabe an der Zeile, mit „Wieder öffnen" als eigener Umkehrung._
  - **US-16.2** given erledigte Threads existieren, when ich „Erledigte anzeigen" wähle, then sehe ich sie mit vollständigem Verlauf und der Aktion „Wieder öffnen".
  - **US-16.3** given ich öffne einen erledigten Thread wieder, when er erscheint, then ist sein Verlauf vollständig und sein Anker steht, sofern die Textstelle inzwischen nicht gelöscht wurde (dann gilt US-17.1); das Wiederöffnen selbst stellt **keine** verworfenen Vorschläge wieder her, sie bleiben als verworfen protokolliert.
  - _Why: bewusste Asymmetrie; sie steht in den bekannten Einschränkungen der README._

- **US-17 · As a** Redakteur, **I want to** merken, wenn die Stelle zu einem Kommentar verschwunden ist, **so that** ich den Verlauf nicht ratlos lese.
  - _Depends on: US-14._
  - **US-17.1** given ein Kommentar-Thread mit Anker, when ich den verankerten Text vollständig lösche, then bleibt der Thread bestehen, ist als „Textstelle gelöscht" gekennzeichnet, zeigt seinen gespeicherten `quotedText` und rutscht ans Ende der Seitenleiste.
  - **US-17.2** WHILE ein Thread keinen Anker mehr hat, shall die Sprungfunktion zur Textstelle nicht angeboten werden.

- **US-18 · As a** Redakteur, **I want to** alle Vorschläge eines Threads auf einmal entscheiden, **so that** ich bei einer zusammenhängenden Änderung nicht einzeln klicken muss.
  - _Depends on: US-11, US-8.10 — nur über den Kommentar-Thread trägt ein Thread mehr als einen Vorschlag._
  - **US-18.1** given ein Thread mit mehr als einem offenen Vorschlag, when ich „Alle übernehmen" oder „Alle verwerfen" wähle, then werden alle offenen Vorschläge dieses Threads in **einer** Transaktion entschieden und ein einziges Rückgängig nimmt die gesamte Aktion zurück.
  - **US-18.2** given darunter ist ein veralteter Vorschlag, when ich „Alle übernehmen" wähle, then wird dieser **nicht** angewendet, die übrigen schon, und ein Hinweis nennt die Zahl der übersprungenen Vorschläge.
  - _Why: eine Sammelaktion, die still einen veralteten Vorschlag anwendet, verletzt die zentrale Zusage._
  - **US-18.3** given ein Thread mit höchstens einem offenen Vorschlag, when ich seine Karte betrachte, then werden die Sammelaktionen nicht angeboten.

### Zustände und erster Eindruck

- **US-19 · As a** Redakteur, **I want to** sehen, wie lang mein Text ist, **so that** ich die Grenze meines Zielformats im Blick habe.
  - _Depends on: US-5, US-8 — US-19.4 misst gegen offene Vorschläge._
  - **US-19.1** given Zielformat LinkedIn-Post, when ich schreibe, then zeigt der Kopfbereich `committedText(doc).length` gegen 3.000 Zeichen.
  - **US-19.2** given der Zähler überschreitet 3.000, when ich weiterschreibe, then ist die Anzeige als Überschreitung gekennzeichnet, aber die Eingabe wird **nicht** blockiert.
  - _Why: Durchsetzung ist Teil des zurückgestellten Self-Checks; hier ist der Zähler reine Anzeige._
  - **US-19.3** given Zielformat Redaktioneller Absatz, when ich schreibe, then zeigt der Kopfbereich die Zeichenzahl ohne Grenze.
  - **US-19.4** given offene Vorschläge, when ich den Zähler lese, then enthält er den Text offener Löschungen und **nicht** den Text offener Einfügungen.

- **US-21 · As a** Prüfer, **I want to** nach dem Setup sofort etwas Sehenswertes vorfinden, **so that** ich den Kern beurteilen kann, ohne erst selbst Inhalte anzulegen.
  - _Depends on: US-1, US-8, US-9, US-14, US-15._
  - **US-21.1** given ein frischer Clone, when `npx prisma migrate dev` durchgelaufen ist, then existiert ein deutschsprachiger Demo-Draft zum Thema Stadtbäumen mit formatiertem Text, einem offenen `replace`-Vorschlag, einem offenen `setBlockType`-Vorschlag, einem Kommentar-Thread mit mindestens zwei Nachrichten und einem daran hängenden Vorschlag (US-8.10).
  - **US-21.2** WHILE die Demo-Inhalte erzeugt werden, shall dies durch Aufruf der Modulkommandos geschehen, nicht durch handgeschriebenes JSON mit Marken. _Why: handgeschriebene Marken sind der einfachste Weg, ein inkonsistentes Dokument in einen frischen Clone zu liefern, wo die Clean-Clone-Prüfung es nicht bemerkt._
  - **US-21.3** given der Demo-Draft ist gelöscht, when ich die Startseite öffne, then sehe ich den Empty State aus US-1.2 — die Demo-Inhalte werden nicht neu erzeugt.

## Design

Die Gestaltungssprache wird mit dieser Spec **festgelegt**; das Repository hat bisher keine. Richtung: **Korrekturfahne** — Papierton, Serifen-Lesespalte, klassische Korrekturfarben. Der Diff ist die Metapher, nicht bloß eine Einfärbung. Der Mockup, aus dem sie entschieden wurde, liegt unter [`docs/design/editor-korrekturfahne.html`](../docs/design/editor-korrekturfahne.html).

**Gestaltungssprache**

| | |
|---|---|
| Grundton | warmes Papier `#f7f3ec`, Flächen `#fffdf8`, Linien `#ddd4c6` / `#cabfad` |
| Schrift Fließtext | Newsreader (Serife), 18,5 px, Zeilenhöhe 1,62, Lesespalte max. 63 Zeichen |
| Schrift Bedienung | Instrument Sans, 12–14 px |
| Löschung | `<del>`, `#a8231f`, durchgestrichen, zarte Hinterlegung |
| Einfügung | `<ins>`, `#1c5a96`, unterstrichen, zarte Hinterlegung |
| Anker | `#c99a2e`, Unterlinie plus zarte Hinterlegung |
| Primäraktion | Tinte auf Papier (schwarze Fläche), nicht farbig |
| Radien | 5–8 px · Schatten sehr flach · keine Verläufe außer im Hintergrund |

_Why: der Nutzer ist Redakteur, nicht Gärtner. Eine Serifen-Lesespalte sagt vor dem ersten gelesenen Wort, dass es um den Text geht. Helles Thema, kein Dunkelmodus in dieser Spec._

**Startseite** — Draft-Liste als Karten mit Titel, Zielformat-Badge, relativer Zeitangabe und Kontextaktionen (Umbenennen, Löschen); primäre Aktion „Neuer Draft" im Kopfbereich; Empty State mittig mit Erklärung und derselben Aktion.

**Editor-Seite** — zweispaltig: Lesespalte links, Thread-Seitenleiste rechts (372 px, fest).

- *Kopfbereich:* Rücksprung zur Liste, Titel als direkt bearbeitbares Feld, Zielformat-Badge, rechts Zeichenzähler und Speicherstatus.
- *Werkzeugleiste:* Fett, Kursiv, H2, H3, Aufzählung; Trenner; Modus-Umschalter als Segmentsteuerung „Bearbeiten | ✎ Vorschlagen"; im Vorschlagen-Modus rechtsbündig ein Hinweisstreifen, dass Absatzumbruch, Zeichenformat und Aufzählung gesperrt sind. Diese Schaltflächen sind dann sichtbar deaktiviert.
- *Lesespalte:* Fließtext mit Diff-Auszeichnung inline; Blöcke mit offenen Vorschlägen tragen eine Änderungsmarke in der linken Rinne.
- *Seitenleiste:* Überschrift „Threads" mit Zähler, darunter Karten in Dokumentreihenfolge, ankerlose Threads am Ende, erledigte Threads hinter „Erledigte anzeigen".

**Thread-Karte** — eine Komponente für alle Fälle, Abschnitte je nach Inhalt: Art-Etikett und Zeit; zitierter Wortlaut einzeilig gekürzt; Diff-Block mit `−`/`+`-Zeilen je Vorschlag; Nachrichtenverlauf; bei Veralten ein Warnstreifen; Aktionsleiste (Übernehmen / Verwerfen / Alle übernehmen / Alle verwerfen / Erledigt); Antwortfeld. Zustände: *offen*, *ausgewählt*, *veraltet*, *entschieden* (Protokoll ohne Aktionen), *ankerlos*.

**Empty States** — drei, jeder mit einer Erklärung und einer Aktion: keine Drafts (US-1.2), leerer Draft (US-5.4), keine Threads (US-10.5).

## Implementation decisions

- **Ein Vorschlag ist ausgezeichneter Text im Dokument, keine Koordinate daneben.** `insertion` und `deletion` als Marken mit `suggestionId`, `blockTypeChange` als Node-Attribut mit `suggestionId`/`from`/`to`, `threadAnchor` als Marke mit `threadId`. Ein `replace` ist kein eigener Typ, sondern beides unter einer Kennung. _Why: der Vorentwurf speicherte Positionen als Ganzzahlen neben dem Dokument und leitete „veraltet" daraus ab; vier Prüfrunden, jede Korrektur mit neuem Defekt. Die Ursache war die zweite Kopie der Position (ADR-0003 ist entsprechend neu zu fassen)._
- **Das Modul exportiert eine benannte Kommandoschnittstelle**, und der Vorschlagen-Modus ist ein dünnes Plugin darüber, das Tastatur- und Eingabeereignisse auf diese Kommandos abbildet:
  `suggestInsertText`, `suggestDeleteRange`, `suggestReplaceRange`, `suggestSetBlockType`, `acceptSuggestion`, `rejectSuggestion`, `acceptAllInThread`, `rejectAllInThread`, `openCommentThread`, `postMessage`, `resolveThread`, `reopenThread` — jeweils `(state, …) → Transaction | { ok: false, reason }`.
  _Why: ohne benannte Kommandos wäre jedes Verhalten aus US-8 nur über `handleTextInput` erreichbar, das eine `EditorView` braucht. Das Erfolgskriterium „prüfbar gegen einen nackten `EditorState`" hängt daran — und in Spec 002 ruft der KI-Adapter genau diese Kommandos auf. Das ist der Grund, warum Schritt 1 vor Schritt 2 steht._
- **Das Modul exportiert außerdem Markenspezifikationen und ein ProseMirror-Plugin:** `excludes: ''`, `inclusive: false`, semantisches `toDOM` (`<del>` / `<ins>` mit `aria-label`), `transformPasted`, und ein `appendTransaction`, das Vorschlagsmarken aus Inhalt entfernt, dessen Transaktion weder den Meta-Marker des Moduls noch den der Undo-Historie trägt (C-2). Das sind Invarianten des Moduls, keine Entscheidungen des Aufrufers.
- **`kind` wird aus den Marken abgeleitet, nicht gespeichert.** Damit gibt es keinen Zustand, in dem ein gespeichertes `replace` auf Marken zeigt, die nur noch eine Löschung sind (US-8.8).
- **Veralten ist ein Zeichenkettenvergleich über den ganzen Bereich.** `quotedText` ist `committedTextIn(doc, spanVonErsterBisLetzterDeletionMarke)` und wird bei **jeder** Bearbeitung im Vorschlagen-Modus neu festgehalten; gemessen werden damit nur Änderungen aus dem Bearbeiten-Modus. `setBlockType` vergleicht analog die aktuelle Blockart gegen `from`. Kein Zeitstempel, keine Koordinate. _Why: Marken decken vollständiges Löschen strukturell ab, teilweises Ändern nicht — und die Verkettung der markierten Textknoten allein übersieht Nutzertext, der mitten hineingetippt wurde._
- **Übernehmen und Verwerfen wirken auf die Marken, nicht auf den Bereich.** Unmarkierter Nutzertext im Inneren eines Vorschlags bleibt in allen vier Fällen unangetastet (US-11.2, US-11.3).
- **Jeder Vorschlag gehört zu genau einem Thread.** Aus dem Vorschlagen-Modus entsteht ein *impliziter* Thread ohne Nachrichten und **ohne eigenen `threadAnchor`** — seine Position ist die seines Vorschlags. Liegt die Bearbeitung im Anker eines Kommentar-Threads, tritt sie diesem bei (US-8.10). ADR-0004 bleibt unverändert; die Seitenleiste ist die einzige Fläche für Entscheidungen. _Why: ein eigener Anker am impliziten Thread stürbe mit dem Text, den sein eigener Löschvorschlag entfernt — die Karte läse sich nach erfolgreichem Übernehmen als „Textstelle gelöscht"._
- **`Suggestion.reason` ist optional.** Vom Menschen erzeugte Vorschläge haben keine Begründung; die der KI liegt in Spec 002 als Nachricht im Thread, wo sie beantwortbar ist. _Why: Nutzerentscheidung — der Vorschlagen-Modus wurde bewusst gegenüber einem Formular mit Begründungsfeld gewählt._
- **Überlappung ist im Vorschlagen-Modus strukturell ausgeschlossen** (US-8.4, US-8.6). Die Ablehnung `overlaps-pending` bleibt Teil der Modulschnittstelle für den KI-Aufrufer.
- **Zwei getrennte Vorgänge, die oft verwechselt werden:** `reconcile` ist eine **serverseitige, einmalige** Bereinigung beim Laden (C-9); die Statusanzeige im Editor ist eine **reine Ableitung** aus den Marken bei jeder Dokumentänderung (US-13.2) und verändert nichts. _Why: eine Bereinigung im Editor landet in der Undo-Historie und macht den frisch geladenen Draft ungespeichert._
- **Das Schema entsteht aus einer geteilten Extension-Liste** in einem Modul ohne `'use client'`; `getSchema(extensions)` liefert daraus das `Schema` für Editor, Server und Tests. Tiptap nimmt kein handgebautes `Schema` entgegen.
- **Persistenz:** `Draft` als Aggregatwurzel mit `doc` (ProseMirror-JSON), darunter `Thread`, `Message`, `Suggestion` (ohne Position und ohne `kind`, mit `quotedText` bzw. `from`). Ein Speichervorgang ist eine Prisma-Transaktion. SQLite mit hartkodiertem `file:./dev.db`.
- **Tests:** Die Mechanik wird über die Kommandos gegen einen nackten `EditorState` geprüft — die vier Zellen von Übernehmen/Verwerfen je Art, die Veralten-Fälle einschließlich „Bindestrich mitten hinein" und „Blockart im Bearbeiten-Modus geändert", die Invariante aus C-5 nach jeder Operation, die Klartextprojektion an den Beispielen aus C-7, und Rückgängig nach jeder Entscheidungsart. Die Oberfläche wird mit React Testing Library geprüft, kein Playwright. _Why: die Papierprüfung des Vorentwurfs hatte eine nachweisbare Obergrenze; die fiddligen Regeln gehören unter Tests, nicht unter weitere Prüfrunden._
- **Der Zuschnitt ist bewusst groß.** Diese Spec deckt die gesamte KI-freie Fläche ab, einschließlich der Draft-Verwaltung. Das ergibt einen langen Lauf mit einer großen Abnahme am Ende; die Alternative — Draft-Verwaltung als eigene Spec — wurde erwogen und verworfen. _Why: Nutzerentscheidung, in Kenntnis der Prüfkosten._
