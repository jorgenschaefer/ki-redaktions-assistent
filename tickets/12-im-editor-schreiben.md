---
id: 12
status: todo
depends_on: [11]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Im Editor schreiben, formatieren und die Textlänge im Blick behalten

## Satisfies
- **US-5.1** – Tippen erscheint unmittelbar und trägt keine Vorschlagsmarke
- **US-5.2** – Fett, Kursiv, H2, H3 und Aufzählung werden übernommen und persistiert
- **US-5.4** – Empty State im Textbereich eines leeren Drafts
- **US-19.1** – Zeichenzähler gegen 3.000 beim LinkedIn-Post
- **US-19.2** – Überschreitung wird gekennzeichnet, nicht blockiert
- **US-19.3** – Zeichenzahl ohne Grenze beim redaktionellen Absatz
- **US-19.4** – der Zähler enthält offene Löschungen und keine offenen Einfügungen
- **C-6** – der Zähler benutzt ausschließlich `committedText`
- **C-16** – die zweispaltige Editor-Ansicht funktioniert ab 1024 px

## Preconditions
- Ticket 02 hat die Editor-Route mit Kopfbereich und leerer Textfläche angelegt.
- Ticket 04 hat die geteilte Extension-Liste um die vier Auszeichnungen ergänzt.
- Ticket 05 hat `committedText` bereitgestellt.
- Ticket 11 hat den Ladeweg bereitgestellt, der Dokument und Zeilen liefert.

## Touches
- Die Editor-Route aus Ticket 02, in der bisher eine leere Textfläche stand.
- Das Vorschlags-Modul aus Ticket 06, dessen Plugin-Fabrik hier mit dem geladenen Bestand aufgerufen wird.
- Den Kopfbereich aus Ticket 02, der um den Zeichenzähler wächst.

## Provides
- **Alle drei Wege zu einem Blockartwechsel im Bearbeiten-Modus** — Schaltfläche, Tastenkürzel und Eingaberegel `## ` — rufen die attributerhaltenden Befehle aus Ticket 10 auf, nicht Tiptaps Vorgabe. Nur die Schaltfläche zu verdrahten genügt nicht: die anderen beiden zerstören einen offenen Blockart-Vorschlag, statt ihn veralten zu lassen (US-9.4), und sie sind die Wege, die ein geübter Nutzer nimmt. Die Aufzählung braucht das nicht: sie umschließt den Absatz, statt ihn zu ersetzen, sodass unter der scharfen C-2-Fassung aus Ticket 04 seine Attribute unangetastet bleiben. Ein Test hält das fest, statt es zu vermuten.
- Den Tiptap-Editor auf der geteilten Extension-Liste, mit Werkzeugleiste in ihrer Bearbeiten-Fassung und der Lesespalte in der Gestaltungssprache — die Fläche, in die Ticket 14 den Modus-Umschalter setzt und auf der Ticket 16 den Diff darstellt.
- **Den beim Erzeugen des Editors befüllten Zeilenspeicher**: die Zeilen aus dem Ladeweg von Ticket 11 gehen über die Plugin-Fabrik aus Ticket 06 in dessen Anfangszustand. Ticket 13 liest von dort, Ticket 17 zeigt es an.
- Den Ort, an dem die Editor-Instanz lebt, über den Ticket 13 Dokument und Zeilen zum Speichern liest.

## Out of scope
- Autospeichern und Speicherstatus. Ticket 13.
- Der Vorschlagen-Modus. Ticket 14 ergänzt Umschalter und Sperren an der hier entstehenden Werkzeugleiste.
- Die Diff-Darstellung und die Seitenleiste. Tickets 16 und 17.
- Eine Durchsetzung der 3.000 Zeichen. Der Zähler zeigt an; Durchsetzung ist Teil des zurückgestellten Self-Checks.

## Verification
- **US-19.4** und **C-6** brauchen einen Draft mit offenen Vorschlägen — über die Kommandos aus Ticket 06 herstellbar. Der Test vergleicht den Zähler mit `committedText(doc).length`, nicht mit der Textlänge des Dokuments, die wegen der Einfügungsmarken abweicht.
- **Ein Test lädt einen gespeicherten Draft mit Vorschlägen und prüft, dass der Zeilenspeicher danach besetzt ist.** Ohne ihn fällt erst in Ticket 17 auf, dass nach jedem Neuladen keine Karte mehr erscheint.
- **Blockstruktur-Änderungen im Bearbeiten-Modus dürfen die Invariante aus C-5 nicht brechen.** Die Eingabetaste mitten in einem offenen Vorschlag teilt den Block und verteilt seine Auszeichnungen auf zwei; die Rücktaste an einer Blockgrenze führt zwei Vorschläge zusammen. Im Vorschlagen-Modus ist die Eingabetaste gesperrt (US-7.3), im Bearbeiten-Modus nicht. **Die Auflösung ist nicht Abweisen** — im Bearbeiten-Modus ist die Eingabetaste nicht gesperrt (US-7.3 gilt nur im Vorschlagen-Modus) und US-5.1 sagt unmittelbare Wirkung zu. Stattdessen bleibt der Vorschlag im **führenden** Block: Auszeichnungen, die durch die Strukturänderung in einen anderen Block gerieten, werden entfernt, und das `blockTypeChange` bleibt am führenden Block. Der Vorschlag überlebt damit als Ganzes in einem Block, sein Bereichstext stimmt nicht mehr mit dem festgehaltenen Wortlaut überein, und er meldet „Text geändert" (US-12.1) — die vorhandene Antwort auf „der Nutzer hat meine Zielstelle umgebaut", ohne neuen Mechanismus. Ein Test führt Teilen und Zusammenführen aus und lässt danach die erweiterte Prüffunktion aus Ticket 04 laufen.
- **C-16** trägt hier die zweispaltige Ansicht: Lesespalte mit 63 Zeichen plus die 372 px feste Seitenleiste aus Ticket 17 müssen bei 1024 px nebeneinander stehen, ohne waagerechtes Scrollen.
