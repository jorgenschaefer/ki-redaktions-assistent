# KI-Redaktions-Assistent

Ein Werkzeug, um kurze deutschsprachige Content-Drafts zu Stadtgrün, Straßenbäumen, Parks und Gärten gemeinsam mit einer KI zu schreiben. Man schreibt selbst, markiert eine Stelle, sagt der KI was daran stört — und bekommt gezielte, begründete Änderungsvorschläge, die als Diff im Text sichtbar sind und einzeln angenommen oder verworfen werden.

> **Status: im Bau.** Das Gerüst steht — Spezifikation, Architekturentscheidungen, Gestaltungssprache und ein grüner Testlauf. Die Fachfunktionen der ersten Ausbaustufe entstehen gerade.

## Setup

Vorausgesetzt ist Node.js 20.19 oder neuer. Sonst nichts — kein Docker, keine Datenbankinstallation, keine Umgebungsvariable:

```bash
npm install
npx prisma migrate dev   # legt die SQLite-Datei an und führt die Migrationen aus
npm run dev
```

Die Datenbank ist eine Datei unter `prisma/dev.db`; ihr Pfad steht als eine Zeile in `src/db/database-url.ts`, aus der sowohl die Migrationen (`prisma.config.ts`) als auch die Anwendung lesen. Für den Start wird keine Umgebungsvariable gebraucht. `DATABASE_URL` überschreibt den Pfad **nur für die Anwendung** — das ist der Zugang der Tests zu ihrer Datenbank im Arbeitsspeicher, kein Schalter für den Betrieb: die Migrationen folgen ihm nicht. Der Entwicklungsserver läuft danach auf <http://localhost:3000>.

Alle Prüfungen auf einmal — Typen, Linter, Tests:

```bash
npm run check
```

Für die erste Ausbaustufe wird **kein API-Key gebraucht** — sie enthält keine KI. Ab der zweiten gehört er in `.env.local` (nicht versioniert):

```
ANTHROPIC_API_KEY=
AI_MODEL=                # optional, Standard: claude-opus-5
```

## Priorisierung

Gebaut wird in Schritten, damit die Mechanik bewiesen ist, bevor eine zweite Partei sie benutzt:

1. **[Spec 001](specs/001-editor-und-vorschlaege.md) — Editor mit Vorschlagen-Modus, Kommentaren und Threads.** Schreiben, formatieren, Änderungen vorschlagen, kommentieren, übernehmen, verwerfen — ausschließlich vom Menschen bedient, ohne jede KI. Ein deterministischer Aufrufer, vollständig ohne Modellaufrufe testbar.
2. **Spec 002 — die KI als zweiter Aufrufer derselben Kommandos.** Der KI-Adapter ruft dieselben Funktionen auf wie der Vorschlagen-Modus; das Modul kennt den Unterschied nicht. Dazu kommen der Dokument-Thread als Chat-Fläche und die Zitatauflösung.
3. **Spec 003 — Quellen- und Metadaten-Bereich.** In der Aufgabenstellung Pflicht, aber vom Kern unabhängig und ohne Eingriff in den Edit-Mechanismus nachrüstbar.

Dass zwei unabhängige Aufrufer dieselbe Schnittstelle bedienen können, ist der Beleg dafür, dass die Schnittstelle stimmt. Der Grund für diese Reihenfolge ist Erfahrung, nicht Vorliebe: der erste Entwurf des Mechanismus wurde auf Papier entworfen, während sein einziger Aufrufer hypothetisch war, und scheiterte an vier Prüfrunden.

**Bewusst nicht eingeplant:** der Self-Check der KI (echte Umlaute, Zeichenlimit, keine erfundenen Zahlen) — eine Erweiterung, hinter der der Kern vorgeht. Die Sammlung zurückgestellter Ideen mit Begründung liegt in [`specs/IDEAS.md`](specs/IDEAS.md).

## Architekturüberblick

| ADR | Thema |
|---|---|
| [ADR-0001](docs/adr/0001-technologie-stack.md) | Technologie-Stack: Next.js, TypeScript, Tailwind, Prisma/SQLite, Vercel AI SDK |
| [ADR-0002](docs/adr/0002-editor-tiptap-prosemirror.md) | Rich-Text-Editor: Tiptap auf ProseMirror |
| [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md) | Vorschläge als Auszeichnung im Dokument |
| [ADR-0004](docs/adr/0004-threads-als-einzige-ki-oberflaeche.md) | Threads als einzige KI-Oberfläche |

Die Gestaltungssprache ist in Spec 001 festgehalten; der Entwurf, aus dem sie entschieden wurde, liegt unter [`docs/design/`](docs/design/editor-korrekturfahne.html).

## Wie der Edit-Mechanismus funktioniert

Die KI schreibt das Dokument nie neu. Sie schlägt einzelne, begründete Änderungen vor, die im Text als Diff erscheinen — Löschungen durchgestrichen, Einfügungen unterstrichen — und einzeln übernommen oder verworfen werden. In der ersten Ausbaustufe erzeugt derselbe Mechanismus die Vorschläge des Menschen: ein Umschalter „Bearbeiten ↔ Vorschlagen" wie in Google Docs.

**Ein Vorschlag ist ausgezeichneter Text im Dokument, keine Koordinate daneben.** Eine `insertion`-Marke auf Text, den ein Vorschlag hinzufügen will, eine `deletion`-Marke auf Text, den er entfernen will, beide mit derselben Kennung. Ein Ersetzen ist kein eigener Typ, sondern beides zusammen.

Übernehmen und Verwerfen sind damit Textoperationen, keine Statusverwaltung:

| | `insertion`-Text | `deletion`-Text |
|---|---|---|
| **Übernehmen** | Marke entfernen, Text bleibt | Text löschen |
| **Verwerfen** | Text löschen | Marke entfernen, Text bleibt |

`committedText` zeigt den Text ohne die offenen Vorschläge und ist die einzige Quelle für Zeichenzähler, KI-Kontext und Zitatauflösung.

**Warum so, und nicht anders.** Der erste Entwurf speicherte Vorschlagspositionen als Ganzzahlen neben dem Dokument und leitete beim Lesen ab, ob ein Vorschlag noch anwendbar ist. Vier Prüfrunden fanden jeweils blockierende Fehler, und jede Korrektur brachte einen neuen. Die Ursache war nie die Regel, sondern die zweite Kopie der Position. Liegt die Auszeichnung im Dokument, führt die Transaktionsmechanik des Editors sie mit, und die ganze Fehlerklasse entfällt. Die Einzelheiten stehen in [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md).

**Was das Marken-Modell nicht von allein löst.** Wird der Zieltext eines Vorschlags nur *teilweise* geändert, bleibt die Marke liegen. Deshalb speichert jeder Vorschlag den bei seiner Erzeugung ausgezeichneten Wortlaut, und ein Zeichenkettenvergleich meldet „Text geändert"; ab dann ist der Vorschlag nur noch verwerfbar. Verglichen wird der **ganze Bereich** zwischen erster und letzter Löschmarke, nicht nur der markierte Text — sonst bliebe ein mitten hineingetippter Bindestrich unbemerkt und das Übernehmen würde die eigene Eingabe des Nutzers vernichten. Ein Vorschlag auf die Blockart speichert entsprechend die Ausgangsblockart.

## Bekannte Einschränkungen

**Aus dem Vorschlags-Modell:**

- **Offene Vorschläge liegen im gespeicherten Dokument.** „Der Dokumentinhalt bleibt unverändert" gilt für die Projektion `committedText`, nicht für das gespeicherte JSON.
- **Ein nur teilweise geänderter Zieltext wird erkannt, aber nicht repariert.** Der Vorschlag wird als „Text geändert" gekennzeichnet und ist nicht mehr übernehmbar; er passt sich nicht an den neuen Wortlaut an.
- **Erneutes Öffnen eines erledigten Threads stellt dessen verworfene Vorschläge nicht wieder her.**
- **Rückgängig nimmt keinen Kommentar zurück.** Es wirkt auf den Text und die Vorschläge darin; einen Kommentar wird man über „Erledigt" los, nicht über Ctrl-Z.
- **Eine entschiedene Vorschlagskarte ohne Kommentar verschwindet** aus der Seitenleiste, statt als Protokolleintrag stehen zu bleiben.

**Aus dem Zuschnitt:**

- Im Vorschlagen-Modus sind **Absatzumbruch, Fett, Kursiv und Aufzählung gesperrt.** Vorschlagbar sind Textänderungen und die Blockarten Absatz, Überschrift 2 und Überschrift 3. Absätze teilen oder zusammenführen geht nicht.
- **Kein Chat-Panel als eigene Fläche.** Der ankerlose Dokument-Thread ganz oben in der Seitenleiste ist die Gesprächsfläche ohne Textbezug ([ADR-0004](docs/adr/0004-threads-als-einzige-ki-oberflaeche.md)).
- **Kein automatischer Retry, wenn die KI eine Textstelle nicht eindeutig treffen kann.**
- **Zielformat ist nach dem Anlegen unveränderlich.**
- **Kein Export** (PDF, DOCX, formatierte Zwischenablage), **keine Bilder, Links, Tabellen oder Fußnoten.**
- **Kein Self-Check** — siehe Priorisierung.

**Aus dem Speichermodell:**

- **Gespeichert wird beim Verlassen des Titel- oder Textfeldes, beim Wechsel aus dem Tab, beim Schließen und vor jedem KI-Aufruf** — nicht laufend während des Tippens. Stirbt der Browser mitten im Satz (Absturz, Stromausfall), ist der angefangene Absatz verloren; alles, was einen dieser Auslöser passiert hat, überlebt den Reload unverändert. Entprelltes Speichern während des Tippens ist bewusst zurückgestellt, siehe [`specs/IDEAS.md`](specs/IDEAS.md).

**Aus dem Betriebsmodell:**

- **Einzelnutzerbetrieb ohne Authentifizierung**, auf SQLite ohne Nebenläufigkeit. Zwei gleichzeitig geöffnete Browser-Tabs auf demselben Draft überschreiben sich gegenseitig — das wird nicht abgefangen. Die Validierung jeder Eingabe gilt trotzdem.
- **Für die KI-Funktionen ist ein API-Key zwingend**, es gibt keinen Demo- oder Mock-Modus. Ohne Key bleiben Editor, Kommentare, der Vorschlagen-Modus und die mitgelieferten Demo-Inhalte vollständig bedienbar.
- **Auf Desktop optimiert**, ab 1024 px. Das Layout bricht auf kleinen Bildschirmen nicht, ist dort aber nicht ausgearbeitet.

## Nutzung agentischer Coding-Tools

_Wird mit der Implementierung ergänzt._ Festzuhalten sind mindestens: welche Werkzeuge in welchen Phasen eingesetzt wurden, wo ihre Vorschläge übernommen und wo sie verworfen wurden, und welche Entscheidungen gegen den ersten Vorschlag des Werkzeugs gefallen sind.

Drei Punkte gehören ohnehin hinein, weil sie den Verlauf geprägt haben:

- **Kalt gegenlesende Prüfagenten haben sich in jedem einzelnen Durchlauf gelohnt.** Sieben Durchgänge gegen Spezifikationen, ADRs und Ticketsätze, jeder mit dem Auftrag, das Artefakt für kaputt zu halten und das zu beweisen — keiner kam leer zurück. Der Durchgang gegen die aktuelle Spec fand unter anderem, dass Rückgängig einen Vorschlag nicht wiederherstellen konnte und dass zwei Tastenanschläge die zentrale Korrektheitszusage aushebelten.
- **Papierprüfung hat aber eine Obergrenze.** Vier Runden an einer einzigen Ableitungsregel, jede die Korrektur der vorherigen korrigierend. Ein Testlauf hätte mehrere dieser Fehler sofort gezeigt. Daraus folgt der Zuschnitt oben: erst die Mechanik bauen und testen, dann eine zweite Partei darauf loslassen.
- **Der erste Vorschlag des Werkzeugs war mehrfach eine Eigenkonstruktion**, wo eine bekannte Oberfläche oder ein Framework-Primitiv das Problem bereits löste — Block-IDs mit Prüfsummen statt des Suggesting-Modus aus Google Docs, eine Positionstabelle statt ProseMirror-Marken. Beide Male war die bekannte Lösung sowohl einfacher als auch richtiger.
