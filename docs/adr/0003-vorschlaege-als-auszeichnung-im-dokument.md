# ADR-0003: Vorschläge als Auszeichnung im Dokument

**Status:** Angenommen · 2026-08-18
**Kontext:** die abgelöste erste Spezifikation (gelöscht, siehe Nachtrag)
**Hängt zusammen mit:** [ADR-0002](0002-editor-tiptap-prosemirror.md), [ADR-0004](0004-threads-als-einzige-ki-oberflaeche.md)

## Kontext

Das Herzstück: Die KI ersetzt nie den ganzen Text. Sie macht einzelne Änderungsvorschläge, die als Diff erscheinen und die der Nutzer einzeln übernimmt oder verwirft.

Dazu eine harte Korrektheitsanforderung: Ein veralteter Vorschlag darf nie falsch angewendet werden.

Die Frage, die alles andere bestimmt: **Wo liegt die Position eines Vorschlags?**

## Entscheidung

**Ein Vorschlag ist ausgezeichneter Text im Dokument, keine Koordinate daneben.** Das ist der Suggesting-Modus aus Google Docs und der übliche Weg in ProseMirror.

| Auszeichnung | Art | Attribute | Bedeutung |
|---|---|---|---|
| `insertion` | Mark | `suggestionId` | Text, den ein Vorschlag hinzufügen will |
| `deletion` | Mark | `suggestionId`, `quotedText` | Text, den ein Vorschlag entfernen will |
| `blockTypeChange` | Node-Attribut | `suggestionId`, `from`, `to` | Blockart, die ein Vorschlag setzen will |
| `threadAnchor` | Mark | `threadId` | Textstelle, an der ein Kommentar-Thread hängt |

Ein `replace` ist kein eigener Typ, sondern eine `deletion` auf dem alten und eine `insertion` mit dem neuen Text unter derselben `suggestionId`. Die Vorschlagsart wird aus den vorhandenen Marken **abgeleitet** und nicht gespeichert.

Übernehmen und Verwerfen sind damit Textoperationen, keine Statusverwaltung:

| | `insertion`-Text | `deletion`-Text |
|---|---|---|
| **Übernehmen** | Marke entfernen, Text bleibt | Text löschen |
| **Verwerfen** | Text löschen | Marke entfernen, Text bleibt |

Eine Projektion trägt den Rest: `committedText(doc)` — Einfügungen weg, Löschungen da, der Text, wie er ohne die Vorschläge dasteht. Sie ist die einzige Quelle für den KI-Kontext und die Zitatauflösung; Verbraucher, die vorher auseinanderlaufen konnten, können es nicht mehr.

**Der eine Punkt, den Marken nicht von allein lösen.** Sie decken *vollständiges* Löschen strukturell ab: verschwindet der Text, verschwindet der Vorschlag. *Teilweises* Ändern decken sie nicht — die Marke bleibt über Text liegen, den der Nutzer inzwischen umgeschrieben hat. Deshalb speichert jeder Vorschlag seinen **Wortlaut** und ein Zeichenkettenvergleich meldet „Text geändert".

Zwei Feinheiten daran sind nicht verhandelbar:

- Der Vergleich läuft über den **ganzen Bereich** von der ersten bis zur letzten `deletion`-Marke, nicht über die Verkettung der markierten Textknoten. Sonst liest sich „Park|-|betreiber" — der Nutzer tippt einen Bindestrich mitten hinein — als unverändert, und das Übernehmen vernichtet seine Eingabe.
- `setBlockType` hat keine `deletion` und damit keinen Wortlaut. Es speichert stattdessen `from`, die Blockart zum Zeitpunkt des Vorschlags, und veraltet, wenn die aktuelle davon abweicht. Ohne dieses Feld wäre es die einzige Art, die nie veralten kann.

## Die verworfene Vorgängerfassung

Der erste Entwurf speicherte Vorschlagspositionen als **Ganzzahlen in Datenbankspalten neben dem Dokument** und leitete „veraltet" beim Lesen aus diesen Zahlen plus dem erfassten Zieltext ab.

Er ging durch **vier gegenlesende Prüfrunden. Jede fand blockierende Defekte, und jede Korrektur brachte einen neuen:**

- Die Ableitungsregel wuchs von einem Zweig auf drei.
- Zweig 2 brauchte eine zeitliche Schranke (`acceptedAt > createdAt`), sonst war jeder neue Vorschlag auf zuvor bearbeitetem Text von Geburt an veraltet.
- Die Ranges angenommener Vorschläge mussten weiter mitgeführt werden, sonst konnte der Zweig in genau dem Fall nie feuern, für den er existierte.
- Das Mitführen ließ dann jeden angenommenen `replace` als veraltet lesen, weil nichts die Ableitung am Status festmachte.
- Die Endpunkt-Ausrichtung beim Remapping (`assoc`) erwies sich als tragend, und die beiden Ziele, die sie bedienen musste, waren nicht gleichzeitig erreichbar.
- Drei serverseitige Wächter waren alle als Textvergleich formuliert und damit für zwei der drei Zweige blind.

**Die Ursache war nie die Regel, sondern die zweite Kopie der Position.** ProseMirrors Transaktionssemantik aus Ganzzahlen in einem anderen Speicher zu rekonstruieren, konvergiert nicht.

Mit der Positionstabelle entfallen ersatzlos: die Veralten-Ableitung und ihre Zweige, `createdAt`/`acceptedAt` als Steuergrößen, die Überlappungsregel, die Endpunkt-Ausrichtung, die geteilte Positionshoheit zwischen Client und Server, die serverseitige Vorher-Prüfung und das Zwei-Schreiber-Transaktionsproblem. Undo funktioniert kostenlos, weil jedes Kommando eine gewöhnliche Transaktion ist.

## Der ehrlich benannte Preis

Das **gespeicherte Dokument enthält die offenen Vorschläge.** „Der Dokumentinhalt bleibt unverändert" gilt für die Projektion `committedText`, nicht für das gespeicherte JSON. Jede Stelle, die den Nutzertext braucht, geht durch diese eine Projektion.

## Fallen, die diese Darstellung mitbringt

Alle sechs stammen aus gegenlesender Prüfung, nicht aus Nachdenken. Sie sind bekannt, nicht neu zu entdecken.

1. **`excludes` ist voreingestellt auf Exklusivität gleichartiger Marken.** Eine zweite `deletion` über denselben Text **entfernt die erste lautlos** — ein Vorschlag verschwindet ohne Ereignis und ohne Statuswechsel. `excludes: ''` setzen und Überlappung selbst ausschließen.
2. **Getippter Text innerhalb eines markierten Bereichs erbt die Marke**, unabhängig von `inclusive`. Die eigene Korrektur des Nutzers innerhalb einer `deletion` wird beim Übernehmen mitgelöscht; sein Text innerhalb einer `insertion` ist für `committedText`, den Zeichenzähler und die KI unsichtbar und verschwindet beim Verwerfen. Nötig sind `inclusive: false` **und** ein `appendTransaction`, das Vorschlagsmarken aus Inhalt entfernt, dessen Transaktion den Meta-Marker des Moduls nicht trägt.
3. **Die Ausnahme für die Undo-Historie ist Teil derselben Regel.** Rückgängig fügt markierten Text über eine eigene Transaktion wieder ein, die den Meta-Marker ebenfalls nicht trägt. Ohne ausdrückliche Ausnahme frisst Regel 2 die Wiederherstellung, und ein übernommener Vorschlag lässt sich nicht zurückholen.
4. **Copy/Paste vervielfacht `suggestionId`.** Eine Kennung, zwei getrennte Bereiche, Übernehmen feuert an beiden. `transformPasted` muss Vorschlags- und Ankermarken sowie `blockTypeChange`-Attribute entfernen.
5. **Ein Klartext-Offset ist keine ProseMirror-Position.** Einfügungsmarkierter Text belegt Positionen, aber keine `committedText`-Offsets; eine Blockgrenze ist ein `\n` in der Projektion und zwei Positionen im Dokument. Nie einen Typnamen für beides verwenden.
6. **Position 0 liegt vor dem ersten Block, nicht darin**, und ein Tiptap-Dokument ist nie strukturell leer — es ist `doc > paragraph`. „Leer" heißt: die Projektion ist die leere Zeichenkette.

Die Klartextprojektion ist deshalb **an Beispielen festgenagelt**, bevor Code entsteht: Blockgrenzen sind Trenner, nicht Abschlüsse (`n` Blöcke → `n−1` Umbrüche), ein einzelner leerer Block projiziert auf `""`, verschachtelte Listenstruktur erzeugt keine zusätzlichen Grenzen. Die verbindlichen Beispiele stehen als C-7 in der Spec.

## Betrachtete Alternativen

**Positionen als Ganzzahlen neben dem Dokument.** Die Vorgängerfassung, oben ausführlich. Verworfen, nachdem vier Prüfrunden zeigten, dass die Fehlerklasse in der Architektur lag und nicht in den Details.

**Block-IDs mit Prüfsummen pro Block.** Der ursprüngliche Entwurf: jeder Top-Level-Knoten trägt eine stabile ID, jeder Vorschlag speichert einen Hash seines Zielblocks. Verworfen aus zwei Gründen. Erstens selbstgebaute Mechanik für ein Problem, das der Editor bereits erprobt löst. Zweitens die erzwungenen Folgeentscheidungen: Prüfsummen auf Blockebene entwerten beim Annehmen eines Vorschlags alle anderen Vorschläge im selben Block, und ohne Mitführen über Nutzereingaben hinweg hätte der Editor gesperrt werden müssen. **Im Entwurfsgespräch als Überkonstruktion verworfen.**

**Rohe Zeichenpositionen vom Modell.** Verworfen. Sprachmodelle zitieren zuverlässig und zählen Zeichen unzuverlässig. Ein um drei Zeichen verschobener Offset wendet die Operation **lautlos** auf die falsche Stelle an — genau der Fehler, den die Anforderung ausschließen soll. Ein nicht auflösbarer Anker scheitert dagegen sichtbar. Bleibt für Spec 002 gültig: das Modell zitiert, das Modul rechnet.

**Reines Suchen-und-Ersetzen ohne Positionsauflösung.** Verworfen. Bei mehrfach vorkommendem Text mehrdeutig, und „Absatz zu Überschrift" lässt sich damit nicht ausdrücken.

**Dokument-Revisionszähler.** Verworfen. Ein globaler Zähler entwertet mit jedem angenommenen Vorschlag alle übrigen, sodass sich pro Antwort nur ein einziger Vorschlag übernehmen ließe.

**Vollständiges Neuschreiben durch die KI.** Nicht erwogen — die Aufgabenstellung schließt es ausdrücklich aus.

## Konsequenzen

- **Ein Vorschlag hat genau eine Position, und die steht im Dokument.** Es gibt keine zweite Kopie, die abweichen könnte.
- **Vorschläge lassen sich in beliebiger Reihenfolge entscheiden.** Das Übernehmen eines Vorschlags verändert den Text und damit unmittelbar die übrigen Marken — niemand rechnet nach.
- **Übernehmen und Verwerfen wirken auf die Marken, nicht auf den Bereich.** Unmarkierter Nutzertext im Inneren eines Vorschlags bleibt unangetastet. Alles andere wäre die Datenverlust-Fehlerklasse, die die Aufgabenstellung prüft.
- **Undo, Redo und Nebenläufigkeit verhalten sich wie beim Tippen**, weil jedes Kommando eine gewöhnliche Transaktion ist. Der angezeigte Status wird aus den Marken abgeleitet; der gespeicherte Status ist Protokoll, nicht Steuergröße.
- **Status ist trotzdem ein zweiter Speicherort.** Eine offene Zeile ohne Marken, Marken ohne Zeile — beides ist erreichbar. `reconcile` läuft deshalb serverseitig beim Laden, bevor der Editor entsteht; liefe es im Editor, wäre seine Änderung der erste Eintrag der Undo-Historie und der frisch geladene Draft ungespeichert.
- **Die Mechanik ist reine Funktionslogik und gut testbar.** Die drei von der Aufgabenstellung benannten Prüfpunkte sind schnelle Unit-Tests gegen einen nackten `EditorState`, keine E2E-Tests — vorausgesetzt, das Modul exportiert benannte Kommandos statt nur auf Tastaturereignisse zu reagieren.
- **Die Oberfläche muss niemandem erklärt werden**, weil sie aus Google Docs bekannt ist. Das war der ausschlaggebende Grund und ist eine Entscheidung zugunsten des Produktgefühls, nicht der Technik.

## Nachtrag

Zwei Angaben oben nannten Dinge, die nie gebaut wurden, und sind
richtiggestellt: `proposedText` — die Gegenprojektion für eine Vorschau — gibt es
nicht, und von den vier genannten Verbrauchern von `committedText` blieben zwei;
Zeichenzähler und Ausgabe sind unter der Abgabefrist gestrichen worden. Die
`deletion`-Marke trägt neben ihrer Kennung den festgehaltenen Wortlaut, worauf
sich der Abschnitt über „Text geändert" weiter unten ohnehin stützt.

Die Spezifikationen, auf die dieses Dokument sich bezog, sind mit ihrer
Erledigung gelöscht. Die Entscheidung selbst gilt unverändert.
