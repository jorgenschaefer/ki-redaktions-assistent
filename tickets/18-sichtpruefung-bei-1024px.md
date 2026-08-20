---
id: 18
status: done
depends_on: []
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Die Sichtprüfung bei 1024 px steht für die Seitenleiste noch aus

## Satisfies

Befund aus `/trace`.

> **C-16** Das Layout shall ab 1024 px Breite funktionieren. _Verifiziert durch Sichtprüfung
> bei 1024 px._

Die Prüfung, die C-16 als ihren Nachweis benennt, ist für die Editor-Seite nie durchgeführt
worden. Belegt sind zwei frühere Läufe: `tickets/02-drafts-anlegen-und-auflisten.md:63`
(Startseite und Dialoge, mit `google-chrome --headless --window-size=1024,768`) und
`tickets/03-drafts-umbenennen-und-loeschen.md:55` (die Draft-Karte). Beide liegen **vor** der
Seitenleiste.

Ticket 11, das die Karte, den Diff-Block, die Aktionsleiste und den Warnstreifen gebaut hat,
hält an `:62` ausdrücklich fest: „C-16 ist nicht durch die von der Spec verlangte Sichtprüfung
bei 1024 px abgedeckt: in dieser Umgebung steht kein Browser zur Verfügung. … Die Sichtprüfung
steht aus.“ Ticket 12 nennt C-16 nicht mehr.

**Die Annahme, unter der das zurückgestellt wurde, gilt hier nicht:** `google-chrome` steht
unter `/usr/bin/google-chrome`, und Ticket 02 hat den Weg mit genau diesem Werkzeug schon
einmal beschritten. Die Prüfung ist also durchführbar, und C-16 ist die einzige Zusage im
ganzen Lauf, deren benannter Nachweis vollständig fehlt.

## Preconditions
- Ticket 11 stellt die zweispaltige Editor-Seite mit Seitenleiste, Karte und Warnstreifen
  bereit.
- Ticket 12 stellt den Demo-Draft bereit — er ist die einzige Vorlage, an der sich Karten mit
  Verlauf, Diff-Block und offenen Vorschlägen ohne Handarbeit ansehen lassen.
- `tickets/02-drafts-anlegen-und-auflisten.md:63` beschreibt das Vorgehen, das schon einmal
  getragen hat.

## Touches
- Nur dann etwas, wenn die Prüfung etwas findet. Erwartet wird ein Protokoll, keine Änderung.

## Provides
- Ein festgehaltenes Ergebnis der Sichtprüfung im `Record` dieses Tickets, sodass C-16 bei der
  Abgabe belegt ist statt behauptet.

## Out of scope
- Jede Ausarbeitung unter 1024 px. Sie ist Non-goal; geprüft wird die Grenze, nicht darunter.
- Ein dauerhafter Bildschirmfoto-Vergleich oder ein Browser-Testlauf in der Suite. C-16
  verlangt eine Sichtprüfung vor der Abgabe, kein zweites Testwerkzeug — und ein
  Prüfwerkzeug einzuführen ist eine Änderung am Projekt, keine Prüfung daran.
- Gestalterische Verbesserungen, die dabei auffallen. Was nicht überläuft und nicht
  unbedienbar ist, bleibt wie es ist.

## Verification
- Bei genau 1024 px Breite, gegen den eingespielten Demo-Draft, mindestens: die Startseite mit
  Draft, die Editor-Seite mit Seitenleiste und drei offenen Vorschlägen, eine Karte mit
  Verlauf und Diff-Block, und ein veralteter Vorschlag mit Warnstreifen und gesperrtem
  Übernehmen — den stellt man her, indem man in den Bereich eines offenen Vorschlags
  hineinschreibt.
- Gesucht wird: kein waagerechter Überlauf, keine überlappenden Spalten, keine abgeschnittene
  Schaltfläche, der Fließtext lesbar breit neben der Seitenleiste von 352 px.
- Das Ergebnis gehört in den `Record` — welche Ansichten, welche Breite, was gefunden wurde.
  Ein „geprüft“ ohne Aufzählung ist so viel wert wie keine Prüfung.
- Findet die Prüfung einen Fehler, den ein Handgriff behebt, wird er hier behoben und im
  `Record` genannt. Findet sie einen, der einen Umbau verlangt, ist das ein `Halt` mit Grund
  `blocked` — die Entscheidung darüber gehört nicht in dieses Ticket.

## Record
**Commit:** 037d77b

**Verification:**
- **C-16 ist sichtgeprüft.** `google-chrome --headless=new --window-size=1024,768`
  (Chrome 151) über das Devtools-Protokoll gegen den gebauten Stand (`npm run build`,
  `next start`) und den eingespielten Demo-Draft. Gemessen wurde `window.innerWidth = 1024`
  bei `innerHeight = 625`; die Fensterhöhe von 768 px enthält die Leiste des Browsers, die
  Breite nicht — 1024 px ist also die Breite des Layouts, und die ist es, die C-16 nennt.
- **Geprüfte Ansichten,** jede mit Bildschirmfoto und Messung: die Startseite mit zwei
  Drafts; die Editor-Seite mit Seitenleiste und drei offenen Vorschlägen; die Karte mit
  Verlauf (Redakteur, KI) und den drei Diff-Blöcken samt Aktionsleiste; ein veralteter
  Vorschlag mit Warnstreifen — hergestellt, indem in den Bereich des offenen
  Löschen-Vorschlags hineingeschrieben wurde — mit gesperrtem „Übernehmen" und
  bedienbarem „Verwerfen".
- **Ergebnis nach der Behebung, auf allen vier Ansichten:** kein waagerechter Überlauf
  (`documentElement.scrollWidth == clientWidth == 1024`), kein Element über die
  Fensterbreite hinaus, keine überlappenden Spalten (Text 0–672 px, Seitenleiste
  672–1024 px), keine abgeschnittene oder überlaufende Schaltfläche. Die Lesespalte misst
  624 px neben der Seitenleiste von 352 px.
- **Zwei Fehler gefunden und behoben,** beide mit je einem Handgriff:
  1. Die Seitenleiste scrollt für sich, war aber kein Positionsbezug. Die über `sr-only`
     absolut positionierten Texte an den Diff-Zeilen bezogen sich deshalb auf den
     Seitenkörper, entkamen dem Zuschnitt der Spalte und machten die ganze Seite um 259 px
     scrollbar (`documentElement.scrollHeight` 884 statt 625), obwohl die Arbeitsfläche auf
     Bildschirmhöhe steht. Sichtbar wurde das, als ein veralteter Vorschlag ins Bild geholt
     wurde: der Kopfbereich schob sich zur Hälfte aus dem Bild. Der zweite Rollbalken nahm
     der Lesespalte außerdem 15 px (609 statt 624). `relative` auf der Spalte behebt es;
     `offsetParent` der Texte ist wieder die Spalte.
  2. Die stehende Überschrift „Threads" erbte über `bg-inherit` den zu 40 % durchscheinenden
     Farbton der Spalte. Der Text der Karten stand beim Scrollen sichtbar durch sie hindurch,
     beides unlesbar. Sie ist jetzt deckend.
- **Nicht als Fehler gewertet:** der überlange Draft-Titel auf der Startseite wird gekürzt
  statt umbrochen — das ist die Absicht aus Ticket 03 und war dort schon geprüft.

**Decisions:**
- `relative` sitzt auf der Seitenleiste und nicht auf der Vorschlagszeile, in der die
  `sr-only`-Texte stehen — `thread-sidebar.tsx:64`. Verworfen: der nähere Ort. Was seinen
  Inhalt halten muss, ist die scrollende Spalte; jeder künftige absolut positionierte
  Nachfahre entkäme ihr sonst genauso, und die Zeile zu binden hieße, die Regel bei jeder
  neuen Fläche noch einmal zu treffen.
- Die deckende Überschrift bekommt `bg-paper` — `thread-sidebar.tsx:73`. Verworfen:
  `bg-paper-sunken`, der nächstliegende Ton, der aber ein sichtbar dunkleres Band ergibt (in
  der Prüfrunde nachgestellt und fotografiert); verworfen auch ein aus dem Ton der Spalte
  gerechneter eigener Farbwert, weil das Projekt seine Farben als Marken hält. `bg-paper`
  liegt dem gemalten Ton der Spalte auf 3/4/5 von 255 je Kanal nah; im Bild entsteht keine
  Kante.
- Der zweite Fehler ist als Fehler behandelt, nicht als gestalterische Auffälligkeit, die
  das Ticket ausschließt: sich überlagernder, dadurch unlesbarer Text ist kein Geschmack.
  Die Grenze, die das Ticket zieht — „was nicht überläuft und nicht unbedienbar ist, bleibt
  wie es ist" — ist damit gewahrt; nichts sonst Aufgefallenes ist angefasst worden.
- Beide Behebungen sind über Klassennamen festgehalten — `thread-sidebar.test.tsx:138,149`.
  Das ist schwächer als eine Messung, aber jsdom rechnet kein Layout, und ein Browser-Prüf-
  werkzeug in der Suite schließt das Ticket aus. Das Projekt prüft an anderer Stelle
  genauso (`draft-editor.test.tsx:62`).
- `--container-sidebar: 372px` aus `globals.css` entfernt. Befund der Codeprüfung: die Marke
  wird nirgends benutzt und widerspricht dem wirklichen Maß der Spalte von 352 px, sodass
  der Nächste, der sie benutzt, die Spalte um 20 px verstellt.

**Unresolved:**
- **Dieses Ticket ist ohne Qualitätsprüfung ausgeliefert** — bewusst gegen die Abgabefrist
  eingetauscht, auf Weisung. Gelaufen ist allein die Code-Review, und die nur in einer Runde.
- Die Lesespalte ist der zweite Bereich mit eigenem Rollbalken und ebenfalls kein
  Positionsbezug (`draft-editor.tsx:28`). Heute steht dort nichts absolut Positioniertes, und
  auf Verdacht etwas zu setzen wäre Vorrat. Der Nächste, der einen nur hörbaren Text in die
  Lesespalte legt, trifft denselben Fehler.
- Die Prüfung auf `overflow-y-auto` in `thread-sidebar.test.tsx:138` schlägt fehl, wenn die
  Spalte einmal nicht mehr scrollt — dann wäre auch `relative` entbehrlich. Stehen gelassen:
  genau diese Kopplung ist es, die der Test festhalten soll, und der Fehlschlag führt den
  Leser zum Grund.
