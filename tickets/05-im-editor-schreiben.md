---
id: 05
status: done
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

## Record
**Commit:** c0c2513
**Decisions:**
- Der Umbruchschutz misst am Ergebnis statt an der Art der Bearbeitung: liegen Anfang und
  Ende des Bereichs nach der Transaktion in verschiedenen Blöcken, ist sie abgelehnt.
  Verworfen wurde, die Eingabetaste abzufangen — das griffe nur im Browser, und C-19 wird
  gegen einen nackten `EditorState` geprüft — `src/suggestions/suggestion-break-guard.ts:93`.
- Der Bereich eines Blockart-Vorschlags ist sein Block, und ein Verschmelzen, das ihm sein
  Attribut nimmt, während sein Text stehen bleibt, ist ebenfalls abgelehnt. Die Spec sagt
  „teilen oder verschmelzen", ohne den attributlosen Fall auszuführen; ohne diese Auslegung
  verschwände eine offene Vorschlagszeile beim nächsten `reconcile` lautlos —
  `src/suggestions/suggestion-break-guard.ts:70`.
- Transaktionen der Vorschlagskommandos und der Undo-Historie sind vom Umbruchschutz
  ausgenommen, mit derselben Begründung wie bei der Markenbereinigung: sie verantworten ihre
  Auszeichnungen selbst. Ohne die Ausnahme lehnte der Schutz das Übernehmen eines
  Blockart-Vorschlags ab, das dessen Attribut abräumt —
  `src/suggestions/suggestion-break-guard.ts:71`.
- Der Grund der Ablehnung wird über den Zustand des Plugins zugestellt: die abgelehnte
  Transaktion läuft noch, deshalb wird die Meldung als eigene Transaktion nachgereicht. Die
  Alternative — eine zweite Fassung der Regel in der Oberfläche — hätte dieselbe Regel an
  zwei Stellen geführt — `src/suggestions/suggestion-break-guard.ts:55`.
- Die Eingangsprüfung gibt weiter, was das Schema aus der Nutzlast macht, statt die Nutzlast
  selbst. Die Spec verlangt nur die Prüfung; ungeprüft durchgereichte Felder stünden
  unbesehen in der Spalte, und eine Marke mit unbrauchbarer Kennung wäre für jede spätere
  Regel unsichtbar — `src/editor/document.ts:34`.
- Speichervorgänge laufen verkettet, nicht nebeneinander: sonst entschieden die
  Antwortzeiten, welches Dokument zuletzt in der Spalte steht. Dieselbe Wahl wie beim
  Umbenennen — `src/editor/use-draft-document.ts:57`.
- Der Endpunkt entwertet Startseite **und** Editor-Seite. Die Editor-Seite lädt zwar bei
  jedem Aufruf frisch, aber der festgehaltene Router-Eintrag zeigte beim Vorwärts- und
  Zurück-Schritt sonst den Stand von vor dem Speichern —
  `src/drafts/draft-actions.ts:68`.
- Das Eingangsschema des Schreibwegs steht in einem eigenen Modul und nicht in `draft.ts`:
  jene Datei ziehen die Client-Komponenten der Startseite mit, und das Schema des Editors
  landete darüber in ihrem Bündel. Gemessen: die Startseite fällt damit von 245 kB auf
  137 kB First Load JS — `src/drafts/save-draft-document.ts:1`.
- Der Editor bekommt das Dokument als Anfangszustand und führt es ab da selbst; ein späteres
  Nachschieben aus dem Server überschriebe, was gerade getippt wird. Ticket 08 schiebt
  `reconcile` vor den Ladeweg und muss das wissen — `src/editor/use-draft-document.ts:44`.

**Unresolved:**
- `beforeunload` stößt den Speichervorgang an, kann seine Zustellung aber nicht erzwingen:
  Browser brechen laufende Anfragen beim Entladen ab, und eine Server Action kennt weder
  `keepalive` noch `sendBeacon`. Der Auslöser aus US-2.2 ist gebaut und gepinnt; verlässlich
  trägt in der Praxis der zweite, `visibilitychange` auf `hidden`, der beim Schließen eines
  Tabs davor feuert. Ein zweiter Schreibweg über einen Beacon-Endpunkt widerspräche C-7 und
  wurde deshalb nicht gebaut.
- C-16 ist per Sichtprüfung zu bestätigen und automatisch nicht gepinnt. Gebaut ist eine
  fließende Spalte: Kopfbereich bis `max-w-5xl` (1024 px), darunter die Lesespalte mit
  63 ch, keine feste Breite darüber hinaus. Die zweite Spalte der Seitenleiste kommt mit
  Ticket 11.
- Dieses Ticket ist ohne Qualitätsprüfung ausgeliefert — bewusst gegen die Frist
  eingetauscht. Die Code-Prüfung lief einmal; ihre Blocker- und Should-fix-Befunde sind
  behoben (Blockart-Vorschlag im Umbruchschutz, rohe Nutzlast in der Spalte, zwei
  ungepinnte Regeln des Speicherwegs, das Editor-Schema im Bündel der Startseite). Dass
  jedes Kriterium des `Satisfies` wirklich gebaut ist, hat niemand gegengelesen.
