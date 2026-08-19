---
id: 09
status: todo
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
