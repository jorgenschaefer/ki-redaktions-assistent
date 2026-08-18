---
id: 10
status: todo
depends_on: [09]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Blockart vorschlagen und entscheiden

## Satisfies
- **US-9.1** – die Blockart bleibt zunächst unverändert, der Block erhält das Attribut mit Ausgangs- und Zielart
- **US-9.3** – ein weiterer Vorschlag auf denselben Block ersetzt den vorherigen
- **US-11.5** – Übernehmen setzt die Zielart, Verwerfen behält die aktuelle; beides entfernt das Attribut
- **US-9.4** – eine Blockart-Änderung im Bearbeiten-Modus erhält das Attribut, der Vorschlag veraltet
- **US-12.2** – weicht die aktuelle Blockart von der Ausgangsart ab, ist das Übernehmen gesperrt

## Preconditions
- Ticket 08 hat die Veralten-Prüfung im Übernehmen-Kommando verankert.
- Ticket 04 hat das `blockTypeChange`-Attribut mit Ausgangs- und Zielart an den bestehenden Blockknoten bereitgestellt.
- Ticket 09 hat die Zuordnungsregel bereitgestellt, die Blockart-Vorschläge als berührt, aber nicht als Erweiterungsziel behandelt.

## Touches
- Die Kommandoschicht aus den Tickets 06 und 07.
- Die Veralten-Prüfung aus Ticket 08, die einen zweiten Vergleichswert bekommt.

## Provides
- Das Kommando, eine Blockart vorzuschlagen, sowie Übernehmen und Verwerfen über dieselben Kommandos wie bei Textvorschlägen. Das Kommando lehnt einen Bereich ab, der mehr als einen Block berührt — die Werkzeugleiste in Ticket 14 zeigt das an, aber der Schutz gehört ins Modul, weil Ticket 22 und Spec 002 dieselbe Schnittstelle aufrufen.
- Die Veralten-Erkennung für Blockart-Vorschläge über die Ausgangsart am Attribut — dieselbe Regel wie beim Wortlaut, anderer Vergleichswert, ebenfalls im Dokument und damit vom Rückgängig mitgeführt.
- **Blockart-Befehle, die das Attribut erhalten.** ProseMirrors `setBlockType` baut den Zielknoten aus den übergebenen Attributen und verwirft die übrigen, und C-2 entfernt `blockTypeChange` aus eingefügtem Inhalt — ein Blockwechsel ist ein `ReplaceAroundStep` mit einem neuen Knoten. Beides fängt dieses Ticket ab, sonst **verschwindet** ein Blockart-Vorschlag beim Formatieren im Bearbeiten-Modus, statt zu veralten. Ticket 12 verdrahtet die Werkzeugleiste auf genau diese Befehle.
- Die Erweiterung der Abfrage aus Ticket 07 um Vorschläge, die **nur** ein `blockTypeChange` tragen und keine Marken. Tickets 16 und 17 brauchen sie für Rinnenmarke und Karte.
- Die Kodierung der Blockarten als **eine** benannte Aufzählung, die Attribut, Kommando und Werkzeugleiste gemeinsam benutzen.

## Out of scope
- Aufzählung als vorschlagbare Blockart. Sie ist ein umschließender Knoten und kein Attribut; in den Non-Goals ausgeschlossen und zurückgestellt. Vorschlagbar sind Absatz, Überschrift 2 und Überschrift 3.
- Die Verfügbarkeit der Schaltflächen, einschließlich US-9.2. Ticket 14.
- Blöcke teilen oder zusammenführen. Zurückgestellt.
- Ein Blockart-Vorschlag tritt **nie** einem Kommentar-Thread bei (US-8.10, Ticket 20), sondern bekommt immer seinen impliziten. Für einen ganzen Block ist „liegt vollständig im Anker" nicht sinnvoll entscheidbar.

## Verification
- **US-12.2** ist der Fall, den die Marken allein nicht abdecken: ein Blockart-Vorschlag hat keine `deletion` und damit keinen Wortlaut. Ohne die Ausgangsart wäre er die einzige Art, die nie veralten kann — und die Demo-Inhalte aus Ticket 22 enthalten genau so einen Vorschlag. Der Test nimmt den Weg eines Prüfers: Überschrift 3 vorschlagen, im Bearbeiten-Modus selbst Überschrift 2 setzen, übernehmen wollen.
- **US-9.4** ist der Test, der den Attributerhalt erzwingt, und er nimmt den **echten** Weg, den Ticket 12 später verdrahtet — nicht einen eigens für den Test geschriebenen erhaltenden Helfer. Sonst bleibt die Suite grün, während der Prüfer im fertigen Produkt zusieht, wie sein Vorschlag verschwindet.
- **US-9.3** wendet den Entscheidungsschritt aus Ticket 07 auf dieselbe Transaktion an, in der der neue Vorschlag entsteht, und protokolliert den überholten damit als **verworfen** samt Ausgangs- und Zielblockart und legt für den neuen einen eigenen impliziten Thread an. Der überholte folgt damit derselben Regel wie jede andere Entscheidung. Eine gelöschte Zeile wäre ein sonst nirgends vorkommender Zustand.
