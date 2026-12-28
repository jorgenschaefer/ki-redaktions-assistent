# KI-Redaktions-Assistent

[English version](README.md)

Ein Werkzeug, um kurze deutschsprachige Content-Drafts gemeinsam mit einer KI zu schreiben. Man schreibt selbst, markiert eine Stelle, sagt der KI was daran stört — und bekommt gezielte, begründete Änderungsvorschläge, die als Diff im Text sichtbar sind und einzeln angenommen oder verworfen werden.

![Ein Draft mit drei offenen Vorschlägen der KI, daneben der Thread mit den Begründungen](docs/screenshot.png)

## Worum es bei der KI geht

Ein Sprachmodell macht Fehler. Deshalb schlägt es hier nur vor, und der Mensch entscheidet:

- **Kleine Änderungen statt eines neuen Textes.** Das Modell liefert einzelne Änderungen, jede mit einer Begründung. Es darf nur die markierte Stelle ändern.
- **Der Code prüft jede Antwort.** Passt ihre Form nicht, wird nichts gespeichert. Lässt sich eine einzelne Änderung nicht eindeutig zuordnen, wird nur sie verworfen, und der Thread nennt den Grund.
- **Veraltete Vorschläge sind gesperrt.** Wer den Text eines Vorschlags inzwischen selbst geändert hat, kann den Vorschlag nur noch verwerfen.
- **Weniger Nachdenken, kürzeres Warten.** Mit dem kleinsten Denkaufwand dauerte eine gemessene Anfrage 3,5 statt 45 Sekunden, bei gleich vielen Änderungen.

Die Qualität der Vorschläge wird bisher nicht automatisch getestet: die Tests benutzen ein nachgebildetes Modell.

## Setup

Vorausgesetzt ist Node.js 22.22.2, 24.15 oder 26.15.1 und neuer (die geraden Linien, siehe `engines`). Sonst nichts — kein Docker, keine Datenbankinstallation, keine Umgebungsvariable:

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

## Funktionen

### Der Kern

* **Rich-Text-Editor:** Tiptap auf ProseMirror, mit eigener Auszeichnung für Vorschläge.
* **KI-Chat:** Kommentare und Threads, wie man sie z.B. von Google Docs kennt.
* **Quellen und Metadaten:** Ebenfalls mit Kommentaren abgedeckt - man kann einzelne Textstellen markieren und Quellen hinzufügen.
* **Persistenz:** Auto-save nach 1s, spätestens alle 5s, auf SQLite. Vorschläge liegen im gespeicherten Dokument, nicht in einer separaten Tabelle.

### Produktgefühl

Das Werkzeug fühlt sich an wie Google Docs mit Kommentaren und Threads, nur, dass die KI mitdiskutieren kann. Das ist eine bewusste Entscheidung, um eine bekannte UX zu nutzen, damit sich Benutzer gleich zurechtfinden.

## Architekturüberblick

| ADR | Thema |
|---|---|
| [ADR-0001](docs/adr/0001-technologie-stack.md) | Technologie-Stack: Next.js, TypeScript, Tailwind, Prisma/SQLite, Vercel AI SDK |
| [ADR-0002](docs/adr/0002-editor-tiptap-prosemirror.md) | Rich-Text-Editor: Tiptap auf ProseMirror |
| [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md) | Vorschläge als Auszeichnung im Dokument |
| [ADR-0004](docs/adr/0004-threads-als-einzige-ki-oberflaeche.md) | Threads als einzige KI-Oberfläche |

Die Gestaltungssprache ist **Korrekturfahne**: Papierton, Serifen-Lesespalte, klassische Korrekturfarben — der Diff ist die Metapher, nicht bloß eine Einfärbung.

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
- **Kein Self-Check:** Die KI prüft ihre eigenen Vorschläge nicht, etwa auf erfundene Zahlen oder zu lange Texte.

**Aus dem Speichermodell:**

- **Gespeichert wird entprellt während des Tippens** — eine Sekunde nach dem letzten Anschlag, spätestens alle fünf Sekunden, wenn gar nicht abgesetzt wird. Sofort geschrieben wird außerdem beim Verlassen des Textfeldes, bei jeder Änderung an einer Karte, beim Wechsel aus dem Tab, beim Schließen, beim Verlassen der Seite und vor jedem KI-Aufruf. Ein gescheiterter Versuch wird von selbst wiederholt, mit wachsender Wartezeit, und die Rückkehr ins Netz stößt ihn sofort an. Verloren ist damit höchstens der angefangene Satz. **Der Titel** wird weiterhin beim Verlassen des Feldes geschrieben: ein entprellter Titel setzte mitten im Tippen den vorherigen zurück.

**Aus dem Betriebsmodell:**

- **Einzelnutzerbetrieb ohne Authentifizierung**, auf SQLite ohne Nebenläufigkeit. Zwei gleichzeitig geöffnete Browser-Tabs auf demselben Draft überschreiben sich gegenseitig — das wird nicht abgefangen, und seit entprellt gespeichert wird, steht dieses Fenster durchgehend offen statt nur an den Auslösern. Die Validierung jeder Eingabe gilt trotzdem. Der KI-Endpunkt ist damit auch unangemeldet erreichbar und gibt bei jedem Aufruf Geld beim Anbieter aus; für einen Betrieb über den Einzelplatz hinaus gehören Anmeldung und eine Mengenbegrenzung davor.
- **Für die KI-Funktionen ist ein API-Key zwingend**, es gibt keinen Demo- oder Mock-Modus. Ohne Key bleiben Editor, Kommentare und die mitgelieferten Demo-Inhalte samt Übernehmen, Verwerfen und Veralten-Sperre vollständig bedienbar.
- **Auf Desktop optimiert**, ab 1024 px. Das Layout bricht auf kleinen Bildschirmen nicht, ist dort aber nicht ausgearbeitet.

## Nutzung agentischer Coding-Tools

Gebaut wurde durchgehend mit **Claude Code**, in einer festen Kette [eigener Skills](http://github.com/jorgenschaefer/skills): `/discovery` schreibt die Spec im Gespräch, `/plan` zerlegt sie in Tickets, `/implement` baut je ein Ticket unbeaufsichtigt nach Test-first, `/critique` und `/trace` lesen das Ergebnis kalt gegen. Die Specs und Tickets dieser Läufe wurden nach getaner Arbeit gelöscht und stehen in der Git-Historie, ebenso die Entscheidungsprotokolle im `Record` jedes Tickets.

**Nach Phasen:**

| Phase | Werkzeug | Was es getan hat |
|---|---|---|
| Konzeption | Claude Opus, dialogisch (`/discovery`) | Zwei Spezifikationen und ADR-0001 bis ADR-0004. Der Mensch hat entschieden, das Werkzeug formuliert und die Folgen durchgerechnet. |
| Prüfung der Papiere | Kalt gegenlesende Prüfagenten | Sieben Durchgänge gegen Specs, ADRs und Ticketsätze, jeder mit dem Auftrag, das Artefakt für kaputt zu halten. |
| Zerlegung | `/plan` | Die zweite Spec in zwölf Tickets mit Abhängigkeiten, Preconditions und `Out of scope`. |
| Bau | `/implement`, unbeaufsichtigt über Nacht | Ein Ticket je Lauf, RED-first, mit Ticket-eigener Qualitäts- und Codeprüfung vor jedem Commit. |
| Abnahme | `/critique`, `/trace` | Prüfung des fertigen Standes gegen Spec und Konventionen. |

## Lizenz

[MIT](LICENSE)
