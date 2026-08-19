---
id: 05
status: todo
depends_on: [02, 04]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Im Editor schreiben und den Stand über einen Reload retten

## Satisfies
- **US-1.1** — Tippen ändert den Text unmittelbar und trägt keine Vorschlagsmarken
- **US-1.2** — Absatz zu Überschrift 2 oder 3 machen gilt sofort, ist kein Vorschlag
- **US-1.3** — Tippen im Bereich eines offenen Vorschlags erzeugt unmarkierten Text
- **US-2.1** — Verlassen des Textfelds schreibt den Stand
- **US-2.2** — `visibilitychange` und `beforeunload` schreiben den Stand
- **US-2.4** — Reload zeigt Dokument und Marken unverändert
- **US-2.5** — ein gescheiterter Speichervorgang wird gesagt, nicht verschwiegen
- **C-1**, **C-2** — die Markenbereinigung aus Ticket 04 wirkt im echten Editor
- **C-19** — ein Absatzumbruch im Bereich eines offenen Vorschlags wird abgelehnt
- **C-5** — Editor und Server leiten das Schema aus derselben Extension-Liste ab
- **C-16** — das Layout trägt ab 1024 px

## Preconditions
- Ticket 01 stellt die geteilte Extension-Liste ohne `'use client'` und die Gestaltungssprache als Tailwind-Tokens bereit.
- Ticket 02 stellt das `Draft`-Aggregat mit Dokumentfeld, die Editor-Route mit serverseitigem Laden und die Form der Server Action als validierenden Controller bereit.
- Ticket 04 stellt die vier Auszeichnungen, den Markenwächter und den browserlosen `EditorState` bereit.

## Touches
- Die Editor-Route je Draft: der heute leere Dokumentbereich bekommt den echten Editor.
- Der Kopfbereich der Editor-Seite, der um eine Anzeige des Speicherstands wächst.
- Die Draft-Datenzugriffsschicht, die bisher nur beim Anlegen und Umbenennen schreibt.
- Die Plugin-Liste des Vorschlagsmoduls. Der Umbruchschutz gehört dorthin und **nicht** in eine Editor-Erweiterung, weil er gegen den browserlosen `EditorState` geprüft wird und dieser seine Plugins aus derselben Liste bezieht.

## Provides
- Ein montierter Editor auf der Draft-Seite, dessen `EditorState` dieselben Plugins und dasselbe Schema führt wie der browserlose Zustand der Mechanik-Prüfungen.
- Eine Werkzeugleiste für Fett, Kursiv, Überschrift 2, Überschrift 3 und Aufzählung.
- Ein Weg, das Dokument eines Drafts zu speichern, den spätere Tickets um Threads, Nachrichten und Vorschlagszeilen erweitern, ohne ihn zu ersetzen. **Die schreibende Funktion ist von der Server Action getrennt und ohne sie aufrufbar** — die Action ist der dünne Controller darüber. _Why: Ticket 12 muss denselben Weg aus dem Seed unter `tsx` benutzen, wo es keine Server Action, kein `revalidatePath` und keinen Next-Kontext gibt._
- Eine sichtbare Rückmeldung über gespeichert / ungespeichert / fehlgeschlagen.
- Ein Schutz, der einen Absatzumbruch im Bereich eines offenen Vorschlags ablehnt, das Dokument unverändert lässt und den Grund als Hinweis am Editor zeigt.
- **Eine geteilte Berechnung „Bereich von der ersten bis zur letzten Auszeichnung einer Kennung"**, exportiert statt privat. Vier Stellen brauchen genau diese Regel: der Umbruchschutz hier, der festgehaltene Wortlaut in Ticket 06, die markierte Stelle in Ticket 07 und die Veralten-Erkennung in Ticket 09. _Why: die Prüffunktion aus Ticket 04 rechnet sie bereits, hält sie aber privat. Vier eigene Fassungen wichen an den Rändern voneinander ab, und die Ränder sind hier die ganze Sache._

## Out of scope
- Threads, Kommentare, Vorschläge und die Seitenleiste — Tickets 06 bis 11.
- Entprelltes Speichern während des Tippens. Es ist ausdrücklich zurückgestellt; gespeichert wird allein an den Auslösern aus US-2.
- Der Speicherauslöser nach einer Entscheidung (US-2.6) und vor dem Modellaufruf (US-2.3). Tickets 11 und 10 hängen ihn an denselben Weg.
- Ein Zeichenzähler. Non-goal.
- Die Übersetzung einer KI-Anweisung in Auszeichnungen und die Klartextprojektion — Ticket 06.

## Verification
- US-1.3 und C-19 gehören zusammen und deshalb in dasselbe Ticket: der Kriteriumstext nimmt den Absatzumbruch ausdrücklich vom erlaubten Tippen aus. Beide brauchen ein Dokument, das bereits Auszeichnungen trägt; der browserlose `EditorState` aus Ticket 04 baut es, kein Vorschlagskommando ist dafür nötig.
- C-19 pinnt gegen einen nackten `EditorState`: Enter mitten in einen offenen `replace` lässt das Dokument unverändert, und die Invarianten-Prüffunktion aus Ticket 04 bleibt still. Ohne die Regel verteilte der Umbruch die Löschmarken auf den einen und die Einfügemarken auf den anderen Block. Der Grund gehört sichtbar an den Editor — sonst gibt die Regel ihn an niemanden weiter und die Eingabe versickert kommentarlos.
- **Die Eingangsprüfung des Speicherendpunkts prüft das Dokument gegen das geteilte Schema**, indem sie es durch `nodeFromJSON` führt, nicht bloß gegen die bewusst lose Grobprüfung, die beim Lesen aus der Datenbank steht. Jene sagt ausdrücklich nichts über Schemakonformität; ließe man schemawidriges JSON in die Spalte, stürbe nicht dieser Endpunkt, sondern später der Ladeweg.
- **US-2.4 pinnt auf der Speicherebene** — schreiben, zurücklesen, vergleichen —, nicht am Ladeweg der Route. Ticket 08 schiebt `reconcile` vor das Laden, und ein am Ladeweg gepinnter Test würde dort planmäßig rot, ohne dass etwas kaputt wäre.
- US-2.4 pinnt gegen die Datenbank, nicht gegen den Zustand einer Komponente: schreiben, neu laden, und das Dokument-JSON einschließlich seiner Marken muss gleich sein.
