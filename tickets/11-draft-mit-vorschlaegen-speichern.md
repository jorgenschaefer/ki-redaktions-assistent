---
id: 11
status: todo
depends_on: [10, 03]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Threads und Vorschläge eines Drafts speichern und beim Laden abgleichen

## Satisfies
- **US-6.4** – offene Zeile ohne Auszeichnung wird gelöscht, entschiedene bleiben, Auszeichnungen ohne Zeile werden entfernt
- **C-9** – `reconcile` läuft serverseitig beim Laden, vor dem Erzeugen des Editors
- **C-10** – ein Speichervorgang schreibt alles in einer Datenbanktransaktion
- **C-13** – der Speicher-Endpunkt validiert seine Eingabe

## Preconditions
- Ticket 03 hat das kaskadierende Löschen des `Draft` angelegt.
- Ticket 02 hat die Editor-Route mit ihrem serverseitigen Ladeweg und die Endpunktform angelegt.
- Ticket 06 hat die Datentypen und den Zeilenspeicher bereitgestellt.
- Ticket 10 hat die letzte Vorschlagsart ergänzt.

## Touches
- Das Prisma-Schema aus Ticket 02, das um Thread, Message und Suggestion wächst. Es **importiert die Typen aus Ticket 06** und bildet sie eins zu eins ab — einschließlich `Thread.quotedText`, `Thread.resolved` und des Protokollschnappschusses an der `Suggestion`. Der Schnappschuss hat je Vorschlagsart eine andere Gestalt und wird als eine Spalte mit serialisiertem Inhalt abgelegt, nicht als vier Spalten, von denen je drei leer stehen. Keine datenbankseitig erzeugten Kennungen, weil die Auszeichnung im Dokument die Vorschlagskennung trägt, bevor eine Zeile existiert; Aufzählungen als Zeichenkette, weil SQLite unter Prisma keine kennt.
- Das kaskadierende Löschen aus Ticket 03, das jetzt echte Kinder hat.
- Den serverseitigen Ladeweg der Editor-Route aus Ticket 02, der `reconcile` vorgeschaltet bekommt.

## Provides
- Die Persistenz des gesamten Draft-Zustands — Dokument, Threads, Nachrichten und Vorschlagszeilen — in **einem** Vorgang, auf den Ticket 13 sein Autospeichern setzt. Ein Speichervorgang ersetzt den Zeilenbestand des Drafts vollständig; Zeilen, die der Client nicht mehr führt, verschwinden.
- **Den Ladeweg, der Dokument *und* Zeilen liefert.** Ticket 12 gibt die Zeilen beim Erzeugen des Editors in den Zeilenspeicher; ohne das stünde nach jedem Neuladen ein leerer Bestand, die Seitenleiste bliebe leer, und das erste Autospeichern überschriebe die gespeicherten Zeilen mit nichts.
- `reconcile` als serverseitiger, einmaliger Abgleich beim Laden, der die Widerspruchsfälle auflöst und das Ergebnis **persistiert**, bevor der Editor entsteht. Genau deshalb ist der Draft im Browser danach nicht ungespeichert.

## Out of scope
- Autospeichern, Entprellung, Fehleranzeige. Ticket 13.
- Eine Statusbereinigung im laufenden Editor. Der angezeigte Status wird aus den Auszeichnungen abgeleitet und verändert nichts; `reconcile` läuft nur beim Laden.
- Konfliktbehandlung zwischen zwei offenen Tabs. Zurückgestellt.

## Verification
- **„Auszeichnung" heißt hier Marke *oder* `blockTypeChange`-Attribut.** Ein `setBlockType`-Vorschlag hat keine Marke; wer die Regel wörtlich auf Marken anwendet, löscht beim ersten Laden jeden Blockart-Vorschlag — auch den der Demo-Inhalte, und die Suite bliebe grün. Einer der drei US-6.4-Tests benutzt deshalb ausdrücklich einen `setBlockType`-Vorschlag.
- **Zwei Zustände sind ausdrücklich *keine* Widerspruchsfälle.** Erstens: Auszeichnungen im Dokument bei einer Zeile, die „übernommen" oder „verworfen" sagt — so sieht ein Draft aus, den der Nutzer per Rückgängig zurückgeholt hat (Ticket 18, US-13.2). Zweitens: ein Kommentar-Thread **ohne** Anker — den verlangt US-17.1 zu erhalten. Die Regel „ohne Zeile entfernen" gilt in **eine** Richtung: verwaiste Auszeichnungen verschwinden, verwaiste Threads bleiben.
- Ein impliziter Thread, dessen einzige Vorschlagszeile beim Abgleich verschwindet, verschwindet mit ihr. Die Regel „verwaiste Threads bleiben" gilt für **Kommentar**-Threads, die US-17.1 ausdrücklich erhält; ein implizit angelegter Thread ohne Vorschlag hat keinen Inhalt und keine Bedienung und würde sich sonst über die Zeit ansammeln.
- **US-4.2** wird hier vervollständigt: der in Ticket 03 begonnene Test bekommt je ein Kind.
- **C-10** wird mit einem erzwungenen Fehler in der Mitte geprüft: danach ist nichts geschrieben.
