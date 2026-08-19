---
id: 09
status: done
depends_on: [08]
spec: ../specs/002-vorschlaege-der-ki-im-thread.md
spec_hash: 770638902faa
---

# Einen Vorschlag auf inzwischen geändertem Text nicht mehr übernehmen lassen

## Satisfies
- **US-9.1** — stimmt der Klartext des ganzen Bereichs von der ersten bis zur letzten Löschmarke nicht mehr mit dem festgehaltenen Wortlaut überein, ist der Vorschlag veraltet und nur noch verwerfbar
- **US-9.2** — dasselbe für die Ausgangsblockart eines `setBlockType`
- **US-9.3** — die Sperre wirkt **im Modul**, nicht nur in der Oberfläche
- **US-9.4** — eine offene Zeile ohne jede Auszeichnung im Dokument gilt ebenfalls als veraltet

## Preconditions
- Ticket 08 stellt Übernehmen, Verwerfen, die `Suggestion`-Entität und `reconcile` bereit.
- Ticket 06 stellt die Klartextprojektion auf einen Bereich bereit.

## Touches
- Die Kommandos zum Übernehmen aus Ticket 08, die um die Ablehnung wachsen.

## Provides
- Eine Veralten-Erkennung je offenem Vorschlag, die spätere Oberflächen abfragen können. Sie ist eine reine Ableitung bei jeder Dokumentänderung und verändert nichts.
- **Sie bekommt das Dokument und die offenen Zeilen** und gibt je Zeile einen Zustand zurück. Das Dokument allein genügt nicht: US-9.4 handelt gerade von einer Zeile, zu der im Dokument nichts mehr steht, und die wäre aus dem Dokument nicht zu sehen. Sie bleibt trotzdem eine reine Funktion ohne Browser und ohne Datenbankzugriff — die Zeilen werden ihr gereicht, sie holt sie nicht.
- Die Zustände sind benannt und für die Karte in Ticket 11 unterscheidbar: offen, veraltet wegen geändertem Wortlaut oder geänderter Ausgangsblockart, veraltet mangels Auszeichnung.

## Out of scope
- Die Darstellung des Warnstreifens und die gesperrte Schaltfläche — Ticket 11. Hier entsteht die Wahrheit, nicht ihre Anzeige.
- Eine Reparatur des veralteten Vorschlags. Er passt sich nicht an den neuen Wortlaut an; er ist nur noch verwerfbar. Das ist eine benannte Einschränkung, kein Mangel.
- Ein erneutes Festhalten des Wortlauts. Es gibt keinen Weg mehr, auf dem ein `quotedText` fortgeschrieben würde — er entsteht einmal beim Anlegen des Vorschlags.

## Verification
- **Der Vergleich läuft über den ganzen Bereich von der ersten bis zur letzten Löschmarke, einschließlich darin liegendem unmarkiertem Nutzertext — nicht über die Verkettung der markierten Textknoten.** Der Test, der das trennt, ist der Bindestrich mitten hinein: tippt der Redakteur in `Parkbetreiber` ein Zeichen, bleiben die markierten Knoten unverändert, und eine Umsetzung über sie meldete fälschlich „unverändert". Das Übernehmen vernichtete dann seine Eingabe. Ohne diesen Test ist das Ticket nicht fertig.
- US-9.3 pinnt am Kommando gegen einen nackten `EditorState`: das Übernehmen eines veralteten Vorschlags muss dort abgelehnt werden, wo keine Oberfläche davorsteht.
- US-9.4 braucht ein Dokument, aus dem die Auszeichnungen eines noch offenen Vorschlags getilgt wurden, ohne dass `reconcile` dazwischenlief — der Zustand, den eine Löschung im Editor mitten in der Sitzung erzeugt.
- **Ein reiner `insert` kann nur über US-9.4 veralten, nie über US-9.1.** Er trägt keine `deletion`-Marke, hat also keinen festgehaltenen Wortlaut und keinen Bereich zu vergleichen; solange seine Einfügemarke im Dokument steht, ist er offen. Ein Test hält das fest, damit niemand einen Vergleich erfindet, für den es keine Vergleichsgröße gibt.

## Record
**Commit:** ebf6b24
**Decisions:**
- Die Spec benennt die Zustände nicht. Gewählt: `open`, `text-changed`, `markup-gone`; die geänderte Ausgangsblockart teilt sich `text-changed` mit dem geänderten Wortlaut, weil die Karte in beiden Fällen dasselbe zu sagen hat — `src/suggestions/suggestion-staleness.ts:31`.
- Die veraltete Ausgangsblockart ist im Editor nicht herstellbar: der Umbruchschutz lehnt jede Umtypung eines Blocks ab, solange dessen Vorschlag offen ist, und trüge die Transaktion das Attribut mit, nähme der Markenwächter es ihr wieder ab. Gemessen an einem gebauten Dokument statt an einer Bearbeitung, weil die Sperre den Fall abfängt, der aus dem Speicher hereinkommt — `src/suggestions/test-documents.ts:47`. Verworfen: den Fall als unerreichbar zu streichen; die Spec verlangt ihn ausdrücklich im Modul.
- Eine Löschmarke ohne festgehaltenen Wortlaut gilt als veraltet und nicht als offen. Die Spec schweigt dazu; gewählt ist die Richtung, die nichts vernichten kann — `src/suggestions/suggestion-staleness.ts:88`.
- Zwei Prüfungen aus Ticket 08 hielten fest, dass ein Vorschlag übernehmbar bleibt, in den der Redakteur hineingeschrieben hat. Genau das kehrt US-9.1 um. Sie stehen jetzt auf den Fällen, die es weiterhin gibt — unmarkierter Text **neben** den Marken beim Übernehmen (`src/suggestions/decide-suggestion.test.ts:119`) und der Protokollschnappschuss beim Verwerfen (`:209`) — statt gestrichen zu sein.
**Unresolved:**
- Eine offene Zeile ohne Auszeichnung ist im Modul nicht verwerfbar: `rejectSuggestion` meldet `not-pending`. Beurteilt als richtig — im Dokument ist nichts mehr zu ändern, und die Zeile auf `rejected` zu setzen gehört der Karte aus Ticket 11, die den Zustand kennt. Der Kommentar am Ergebnistyp nennt den Fall jetzt ausdrücklich — `src/suggestions/decide-suggestion.ts:23`.
- Der Protokollschnappschuss eines verworfenen, veralteten `setBlockType` hält die ursprüngliche Ausgangsblockart fest, obwohl der Block eine andere trägt. Spec-konform: der Schnappschuss beschreibt den Vorschlag, nicht das Dokument.
- `isSuggestionStale` läuft für **eine** Kennung dreimal durch das Dokument. Belassen; die Sperre läuft je Entscheidung, nicht je Tastendruck.
- **Das Ticket ist ohne Qualitätsprüfung ausgeliefert** — auf ausdrückliche Anweisung, als Abwägung gegen die Abgabefrist. Gelaufen ist allein die Codeprüfung, und die nur eine Runde. Ihre Befunde sind eingearbeitet, darunter ein echter Fehler: die Erkennung maß einen Vorschlag am Wortlaut einer **fremden** Löschmarke, wenn zwei über demselben Text lagen.
