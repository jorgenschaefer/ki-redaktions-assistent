---
id: 08
status: todo
depends_on: [07]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Veraltete Vorschläge vom Übernehmen ausschließen

## Satisfies
- **US-12.1** – geänderter Wortlaut sperrt das Übernehmen und meldet „Text geändert"
- **US-12.3** – auch der programmatische Aufruf lehnt ab, statt anzuwenden
- **US-12.5** – ein reiner `insert` gilt nie als veraltet
- **US-12.6** – Erweitern im Vorschlagen-Modus hält den Wortlaut neu fest und veraltet nicht

## Preconditions
- Ticket 07 hat Übernehmen, Verwerfen, die Erweiterungsfähigkeit und die Ablehnungsart bereitgestellt.
- Ticket 04 hat den Wortlaut als Attribut der `deletion`-Marke bereitgestellt.
- Ticket 05 hat die Bereichsprojektion bereitgestellt.

## Touches
- Die Kommandos aus den Tickets 06 und 07: Übernehmen prüft den Wortlaut.

## Provides
- Die Veralten-Eigenschaft eines Vorschlags, die Ticket 18 auf der Karte anzeigt und Ticket 21 in der Sammelaktion überspringt.
- Die Zusage, dass das Übernehmen-Kommando einen veralteten Vorschlag ablehnt und die Ablehnung benennt, statt sie stillschweigend zu schlucken.

## Out of scope
- Reparatur. Ein veralteter Vorschlag wird erkannt, nicht angepasst — so steht es in den bekannten Einschränkungen der README.
- Veralten für `setBlockType`. Ticket 10 baut es über die Ausgangsblockart.
- Das Verschwinden eines Vorschlags, dessen Zieltext ganz gelöscht wurde (US-12.4). Ticket 17 — dort gibt es eine Seitenleiste, aus der etwas verschwinden kann.
- Die Darstellung der Sperre. Ticket 18.

## Verification
- Der Vergleich läuft über den **ganzen Bereich** von der ersten bis zur letzten `deletion`-Marke, nicht über die Verkettung der markierten Textknoten. Der Test, der beides unterscheidet, ist verbindlich: ein Vorschlag löscht „Parkbetreiber", der Nutzer tippt im Bearbeiten-Modus einen Bindestrich zwischen „Park" und „betreiber". Die Verkettung liest weiterhin „Parkbetreiber" und meldet nichts; der Bereich liest „Park-betreiber" und meldet „Text geändert". Ohne diesen Test besteht eine falsche Fassung die Suite und vernichtet die Eingabe des Nutzers beim Übernehmen.
- **Der Gegentest gehört dazu:** Text unmittelbar vor oder hinter dem Bereich macht den Vorschlag **nicht** veraltet. Wegen `inclusive: false` landet er außerhalb der Marken, der Bereichstext ist unverändert, und das ist richtig — die zitierten Worte stehen noch da.
- **Der Rückgängig-Test ist der dritte Pflichtfall:** anlegen, erweitern, Rückgängig. Danach muss der Vorschlag **nicht** veraltet sein. Er besteht nur, weil der Wortlaut an der Marke hängt und die Historie ihn mitführt.
- **US-12.3** wird auf Kommandoebene geprüft, nicht über eine deaktivierte Schaltfläche. Die Sperre ist die eine harte Korrektheitszusage der Aufgabenstellung und gehört ins Modul.
