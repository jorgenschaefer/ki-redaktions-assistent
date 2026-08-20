# KI-Redaktions-Assistent

Ein Werkzeug, um kurze deutschsprachige Content-Drafts zu Stadtgrün, Straßenbäumen, Parks und Gärten gemeinsam mit einer KI zu schreiben. Man schreibt selbst, markiert eine Stelle, sagt der KI was daran stört — und bekommt gezielte, begründete Änderungsvorschläge, die als Diff im Text sichtbar sind und einzeln angenommen oder verworfen werden.

> **Status: vorführbar.** Editor, Threads, Vorschläge und der KI-Aufruf stehen und sind grün getestet. Ein mitgelieferter Demo-Draft zeigt den Kern ohne API-Key.

## Setup

Vorausgesetzt ist Node.js 20.19, 22.12 oder 24 und neuer (die geraden Linien, siehe `engines`). Sonst nichts — kein Docker, keine Datenbankinstallation, keine Umgebungsvariable:

```bash
npm install              # erzeugt dabei auch den Prisma-Client
npx prisma migrate dev   # legt die SQLite-Datei an und führt die Migrationen aus
npx prisma db seed       # spielt den Demo-Draft samt Thread und offenen Vorschlägen ein
npm run dev
```

Die Datenbank ist eine Datei unter `prisma/dev.db`; ihr Pfad steht als eine Zeile in `src/db/database-url.ts`, aus der sowohl die Migrationen (`prisma.config.ts`) als auch die Anwendung lesen. Für den Start wird keine Umgebungsvariable gebraucht. `TEST_DATABASE_URL` überschreibt den Pfad **nur für die Anwendung** — das ist der Zugang der Tests zu ihrer Datenbank im Arbeitsspeicher, kein Schalter für den Betrieb: die Migrationen folgen ihm nicht. Der geläufige Name `DATABASE_URL` wird bewusst nicht gelesen: den schreibt `prisma init` in die `.env`, die Next von selbst lädt, und die Anwendung öffnete dann eine nie migrierte Datenbank. Der Entwicklungsserver läuft danach auf <http://localhost:3000>.

Alle Prüfungen auf einmal — Typen, Linter, Tests:

```bash
npm run check
```

Zum **Ansehen und Bedienen der mitgelieferten Demo-Inhalte wird kein API-Key gebraucht**: übernehmen, verwerfen und die Veralten-Sperre sind ohne jede Konfiguration vorführbar. Erst wer die KI selbst fragen will, braucht einen Schlüssel in `.env.local` (nicht versioniert):

```
OPENAI_API_KEY=
AI_MODEL=                # optional, Standard: gpt-5
```

Ohne diese Datei bleibt die Anwendung vollständig bedienbar: „KI fragen“ steht dann an der Karte, ist sichtbar gesperrt und nennt den fehlenden Schlüssel als Grund, statt beim Drücken zu scheitern. Der Server liest den Schlüssel und schickt ihn nie in den Browser — dieser erfährt allein, *ob* einer eingerichtet ist.

## Priorisierung

Gebaut wurde **ein** Ausschnitt, der zusammen ein vorführbares Ganzes ergibt: schreiben, eine Stelle markieren und kommentieren, die KI fragen, ihre begründeten Änderungen als Diff im Text sehen und einzeln übernehmen oder verwerfen.

Ursprünglich war eine Dreiteilung geplant — erst der Mechanismus mit dem Menschen als deterministischem Aufrufer, dann die KI als zweiter Aufrufer derselben Kommandos, dann ein Quellenbereich. Diese Reihenfolge war unter drei Wochen richtig und stellte unter der Abgabefrist das bewertete Merkmal hinten an; gebaut wurde deshalb der zweite Schnitt zuerst. Die Spezifikationen und Tickets, gegen die gearbeitet wurde, sind mit ihrer Erledigung gelöscht — was von ihnen gilt, steht im Code, in den ADRs und hier.

Was daraus gestrichen wurde, steht mit Begründung in [`specs/IDEAS.md`](specs/IDEAS.md) — allen voran der Vorschlagen-Modus für den Menschen (die KI ist jetzt der Erzeuger, er wäre Komfort), der Zeichenzähler und der ankerlose Dokument-Thread.

**Bewusst nicht eingeplant:** der Self-Check der KI (echte Umlaute, Zeichenlimit, keine erfundenen Zahlen) — eine Erweiterung, hinter der der Kern vorgeht.

## Architekturüberblick

| ADR | Thema |
|---|---|
| [ADR-0001](docs/adr/0001-technologie-stack.md) | Technologie-Stack: Next.js, TypeScript, Tailwind, Prisma/SQLite, Vercel AI SDK |
| [ADR-0002](docs/adr/0002-editor-tiptap-prosemirror.md) | Rich-Text-Editor: Tiptap auf ProseMirror |
| [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md) | Vorschläge als Auszeichnung im Dokument |
| [ADR-0004](docs/adr/0004-threads-als-einzige-ki-oberflaeche.md) | Threads als einzige KI-Oberfläche |

Die Gestaltungssprache ist **Korrekturfahne**: Papierton, Serifen-Lesespalte, klassische Korrekturfarben — der Diff ist die Metapher, nicht bloß eine Einfärbung. Der Entwurf, aus dem sie entschieden wurde, liegt unter [`docs/design/`](docs/design/editor-korrekturfahne.html).

## Wie der Edit-Mechanismus funktioniert

Die KI schreibt das Dokument nie neu. Sie schlägt einzelne, begründete Änderungen vor, die im Text als Diff erscheinen — Löschungen durchgestrichen, Einfügungen unterstrichen — und einzeln übernommen oder verworfen werden. Sie ändert dabei ausschließlich Text **innerhalb der Stelle, die der Redakteur markiert hat**: die Zuordnung einer Änderung ist damit Textarithmetik statt Suche im Dokument.

**Ein Vorschlag ist ausgezeichneter Text im Dokument, keine Koordinate daneben.** Eine `insertion`-Marke auf Text, den ein Vorschlag hinzufügen will, eine `deletion`-Marke auf Text, den er entfernen will, beide mit derselben Kennung. Ein Ersetzen ist kein eigener Typ, sondern beides zusammen.

Übernehmen und Verwerfen sind damit Textoperationen, keine Statusverwaltung:

| | `insertion`-Text | `deletion`-Text |
|---|---|---|
| **Übernehmen** | Marke entfernen, Text bleibt | Text löschen |
| **Verwerfen** | Text löschen | Marke entfernen, Text bleibt |

`committedText` zeigt den Text ohne die offenen Vorschläge und ist die einzige Quelle für den KI-Kontext und die Zitatauflösung.

**Warum so, und nicht anders.** Der erste Entwurf speicherte Vorschlagspositionen als Ganzzahlen neben dem Dokument und leitete beim Lesen ab, ob ein Vorschlag noch anwendbar ist. Vier Prüfrunden fanden jeweils blockierende Fehler, und jede Korrektur brachte einen neuen. Die Ursache war nie die Regel, sondern die zweite Kopie der Position. Liegt die Auszeichnung im Dokument, führt die Transaktionsmechanik des Editors sie mit, und die ganze Fehlerklasse entfällt. Die Einzelheiten stehen in [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md).

**Was das Marken-Modell nicht von allein löst.** Wird der Zieltext eines Vorschlags nur *teilweise* geändert, bleibt die Marke liegen. Deshalb speichert jeder Vorschlag den bei seiner Erzeugung ausgezeichneten Wortlaut, und ein Zeichenkettenvergleich meldet „Text geändert"; ab dann ist der Vorschlag nur noch verwerfbar. Verglichen wird der **ganze Bereich** zwischen erster und letzter Löschmarke, nicht nur der markierte Text — sonst bliebe ein mitten hineingetippter Bindestrich unbemerkt und das Übernehmen würde die eigene Eingabe des Nutzers vernichten. Ein Vorschlag auf die Blockart speichert entsprechend die Ausgangsblockart.

## Bekannte Einschränkungen

**Aus dem Vorschlags-Modell:**

- **Offene Vorschläge liegen im gespeicherten Dokument.** „Der Dokumentinhalt bleibt unverändert" gilt für die Projektion `committedText`, nicht für das gespeicherte JSON.
- **Ein nur teilweise geänderter Zieltext wird erkannt, aber nicht repariert.** Der Vorschlag wird als „Text geändert" gekennzeichnet und ist nicht mehr übernehmbar; er passt sich nicht an den neuen Wortlaut an.
- **Rückgängig holt eine Entscheidung nicht zurück.** Ctrl-Z wirkt auf den Text; der Statuswechsel an der Vorschlagszeile daneben bleibt.

**Aus dem Zuschnitt:**

- **Vorschläge kommen ausschließlich von der KI.** Einen Vorschlagen-Modus für den Menschen wie in Google Docs gibt es nicht; der Redakteur schreibt und ändert direkt.
- **Ein Vorschlag liegt in genau einem Absatz.** Vorschlagbar sind Textänderungen und die Blockarten Absatz, Überschrift 2 und Überschrift 3. Absätze teilen oder zusammenführen geht nicht — und ein von der KI geschriebener Erstentwurf entsteht deshalb absatzweise: ein Wort schreiben, markieren, die KI bitten, einen Absatz daraus zu machen.
- **Kein Chat-Panel als eigene Fläche.** Jedes Gespräch hängt an einer markierten Textstelle ([ADR-0004](docs/adr/0004-threads-als-einzige-ki-oberflaeche.md)); einen ankerlosen Dokument-Thread gibt es nicht. Eine Anweisung zum ganzen Text wird gegeben, indem man den ganzen Text markiert.
- **Threads werden gelöscht, nicht erledigt.** Die Seitenleiste wächst.
- **Kein automatischer Retry, wenn die KI eine Textstelle nicht eindeutig treffen kann.**
- **Zielformat ist nach dem Anlegen unveränderlich.**
- **Kein Export** (PDF, DOCX, formatierte Zwischenablage), **keine Bilder, Links, Tabellen oder Fußnoten.**
- **Kein Self-Check** — siehe Priorisierung.

**Aus dem Speichermodell:**

- **Gespeichert wird entprellt während des Tippens** — eine Sekunde nach dem letzten Anschlag, spätestens alle fünf Sekunden, wenn gar nicht abgesetzt wird. Sofort geschrieben wird außerdem beim Verlassen des Textfeldes, bei jeder Änderung an einer Karte, beim Wechsel aus dem Tab, beim Schließen, beim Verlassen der Seite und vor jedem KI-Aufruf. Ein gescheiterter Versuch wird von selbst wiederholt, mit wachsender Wartezeit, und die Rückkehr ins Netz stößt ihn sofort an. Verloren ist damit höchstens der angefangene Satz. **Der Titel** wird weiterhin beim Verlassen des Feldes geschrieben: ein entprellter Titel setzte mitten im Tippen den vorherigen zurück.

**Aus dem Betriebsmodell:**

- **Einzelnutzerbetrieb ohne Authentifizierung**, auf SQLite ohne Nebenläufigkeit. Zwei gleichzeitig geöffnete Browser-Tabs auf demselben Draft überschreiben sich gegenseitig — das wird nicht abgefangen, und seit entprellt gespeichert wird, steht dieses Fenster durchgehend offen statt nur an den Auslösern. Die Validierung jeder Eingabe gilt trotzdem. Der KI-Endpunkt ist damit auch unangemeldet erreichbar und gibt bei jedem Aufruf Geld beim Anbieter aus; für einen Betrieb über den Einzelplatz hinaus gehören Anmeldung und eine Mengenbegrenzung davor.
- **Für die KI-Funktionen ist ein API-Key zwingend**, es gibt keinen Demo- oder Mock-Modus. Ohne Key bleiben Editor, Kommentare und die mitgelieferten Demo-Inhalte samt Übernehmen, Verwerfen und Veralten-Sperre vollständig bedienbar.
- **Auf Desktop optimiert**, ab 1024 px. Das Layout bricht auf kleinen Bildschirmen nicht, ist dort aber nicht ausgearbeitet.

## Nutzung agentischer Coding-Tools

Gebaut wurde durchgehend mit **Claude Code**, in einer festen Kette eigener Skills: `/discovery` schreibt die Spec im Gespräch, `/plan` zerlegt sie in Tickets, `/implement` baut je ein Ticket unbeaufsichtigt nach Test-first, `/critique` und `/trace` lesen das Ergebnis kalt gegen. Die Specs, ADRs und Tickets in diesem Repository sind das Arbeitsmaterial dieser Läufe; die Entscheidungsprotokolle stehen im `Record` jedes Tickets und in der Git-Historie.

**Nach Phasen:**

| Phase | Werkzeug | Was es getan hat |
|---|---|---|
| Konzeption | Claude Opus, dialogisch (`/discovery`) | Zwei Spezifikationen und ADR-0001 bis ADR-0004. Der Mensch hat entschieden, das Werkzeug formuliert und die Folgen durchgerechnet. |
| Prüfung der Papiere | Kalt gegenlesende Prüfagenten | Sieben Durchgänge gegen Specs, ADRs und Ticketsätze, jeder mit dem Auftrag, das Artefakt für kaputt zu halten. |
| Zerlegung | `/plan` | Die Abgabe-Spec in zwölf Tickets mit Abhängigkeiten, Preconditions und `Out of scope`. |
| Bau | `/implement`, unbeaufsichtigt über Nacht | Ein Ticket je Lauf, RED-first, mit Ticket-eigener Qualitäts- und Codeprüfung vor jedem Commit. |
| Abnahme | `/critique`, `/trace` | Prüfung des fertigen Standes gegen Spec und Konventionen. |

**Wo die Vorschläge übernommen wurden.** Die Prüfagenten haben in **jedem einzelnen** Durchlauf etwas gefunden, das den Bau blockiert hätte. Übernommen wurden unter anderem: dass Rückgängig einen entschiedenen Vorschlag wiederherstellte, während seine Zeile entschieden blieb (daraus wurde C-20); dass zwei Tastenanschläge — Enter mitten in einen offenen Vorschlag — die zentrale Blockgrenzen-Invariante aushebelten (daraus wurde C-19); und in Ticket 09 ein echter Fehler, bei dem die Veralten-Erkennung einen Vorschlag am Wortlaut einer **fremden** Löschmarke maß, wenn zwei über demselben Text lagen.

**Wo sie verworfen wurden.** Ein Befund wollte `@prisma/adapter-better-sqlite3` zurück, weil Prisma 7 einen Treiber-Adapter braucht — sachlich richtig, aber das Paket zieht eine native Übersetzung in `npm install` und hätte genau die voraussetzungslose Installation aus C-15 gefährdet; genommen wurde `@prisma/adapter-libsql` mit mitgelieferten Binärdateien. Ein anderer wollte Titel aus unsichtbaren Zeichen (`U+200B`) als leer behandeln — nicht übernommen, weil die Spec „leer oder nur Leerraum" sagt und `U+200B` beides nicht ist; eine eigene Zeichenklasse wäre eine Regel gewesen, die niemand aufgestellt hat. Ein dritter hielt ein `npm`-Override für überflüssig; nachgemessen, `npm audit` meldete ohne es drei hohe Befunde, also blieb es.

**Was der Verlauf über das Werkzeug gezeigt hat:**

- **Kalt gegenlesende Prüfagenten haben sich in jedem einzelnen Durchlauf gelohnt.** Keiner der sieben Durchgänge kam leer zurück, und die Befunde waren keine Kosmetik, sondern Korrektheitslücken in der zentralen Mechanik.
- **Papierprüfung hat aber eine Obergrenze.** Vier Runden an einer einzigen Ableitungsregel, jede die Korrektur der vorherigen korrigierend. Ein Testlauf hätte mehrere dieser Fehler sofort gezeigt. Daraus folgt der Zuschnitt: erst die Mechanik bauen und testen, dann eine zweite Partei darauf loslassen.
- **Der erste Vorschlag des Werkzeugs war mehrfach eine Eigenkonstruktion**, wo eine bekannte Oberfläche oder ein Framework-Primitiv das Problem bereits löste — Block-IDs mit Prüfsummen statt des Suggesting-Modus aus Google Docs, eine Positionstabelle statt ProseMirror-Marken. Beide Male war die bekannte Lösung sowohl einfacher als auch richtiger, und die Positionstabelle hatte vorher vier Prüfrunden mit jeweils neuen Fehlern gekostet.
- **Unbeaufsichtigte Läufe brauchen harte Abbruchbedingungen.** `/implement` hält an, statt zu raten, wenn die Spec schweigt oder ein Ticket nicht mehr zum Code passt; jede getroffene Annahme steht im `Record` des Tickets. Ohne diese Regel wäre der Nachtlauf mit plausibel klingenden Erfindungen weitergelaufen, die niemand mehr auseinandergehalten hätte.
- **Wo die Frist gegen die Sorgfalt stand, ist das protokolliert.** Die Tickets 11 und 12 sind bewusst ohne die zweite, inhaltliche Prüfrunde ausgeliefert; das steht in ihrem `Record` und nicht nur in diesem Absatz.
