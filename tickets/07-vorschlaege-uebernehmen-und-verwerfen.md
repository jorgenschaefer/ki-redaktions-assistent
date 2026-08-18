---
id: 07
status: todo
depends_on: [06]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Vorschläge übernehmen und verwerfen

## Satisfies
- **US-11.1** – Übernehmen einer Einfügung: Marke weg, Text bleibt
- **US-11.2** – Verwerfen einer Einfügung: nur der markierte Text wird gelöscht
- **US-11.3** – Übernehmen einer Löschung: nur der markierte Text wird gelöscht
- **US-11.4** – Verwerfen einer Löschung: Marke weg, Text bleibt

## Preconditions
- Ticket 06 hat Anlege-Kommandos, Datentypen und Zeilenspeicher bereitgestellt.

## Touches
- Die Kommandoschicht aus Ticket 06.

## Provides
- **Den Entscheidungsschritt als eigene, auf eine bestehende Transaktion anwendbare Einheit** — Auszeichnungen entfernen plus Protokollschnappschuss schreiben. Die Kommandos hier sind seine dünne Hülle für den Einzelfall; Ticket 10 (US-9.3) und Ticket 21 (Sammelaktion, Erledigen) wenden ihn mehrfach auf **eine** Transaktion an, was mit zwei Kommandos nicht ginge, weil jedes für sich eine Transaktion zurückgibt. _Ohne diese Form schreibt nur der Einzelfall den Schnappschuss, und ausgerechnet die Wege über Kommentar-Threads — die einzigen, auf denen US-11.6 überhaupt etwas anzeigt — protokollierten Art und Text nicht._
- Die Kommandos zum Übernehmen und Verwerfen eines einzelnen Vorschlags. Beide wirken auf die **Marken**, nicht auf den Bereich: unmarkierter Nutzertext im Inneren bleibt unangetastet.
- **Die Fähigkeit, einen bestehenden Vorschlag zu erweitern** — das Kommando nimmt entgegen, welchem offenen Vorschlag die Bearbeitung zugeschlagen wird, und schreibt dabei den Wortlaut an der Marke fort. *Wann* das geschieht, entscheidet Ticket 09; *dass* es geht, gehört hierher, weil Ticket 08 es für US-12.6 braucht.
- Eine Abfrage, die zu einem Dokument die offenen Vorschläge mit ihren aktuellen Bereichen liefert, in Dokumentreihenfolge.
- Eine benannte Ablehnungsart für „dieser Vorschlag ist nicht mehr anwendbar", die Ticket 08 mit dem Veralten-Fall belegt und Ticket 21 in der Sammelaktion auswertet.

## Out of scope
- Die Ablehnung veralteter Vorschläge. Ticket 08 hängt sie an das Übernehmen-Kommando.
- Sammelaktionen. Ticket 21.
- Die Ablehnung `overlaps-pending` als *ausgelöster* Fall. Sie gehört in die Schnittstelle, weil Spec 002 sie braucht; im Vorschlagen-Modus ist Überlappung strukturell ausgeschlossen.
- Jede Oberfläche. Ticket 18.

## Verification
- Die vier Zellen werden je Vorschlagsart gegen einen nackten `EditorState` geprüft, **einschließlich `replace` als Verbund**: Übernehmen entfernt die Einfügungsmarke *und* löscht den Löschungstext in einer Transaktion, Verwerfen umgekehrt.
- **Ein Vorschlag kann mehrere getrennte `deletion`-Bereiche haben** — C-5 erlaubt unmarkierten Nutzertext dazwischen, und US-5.3 erzeugt ihn im Regelbetrieb. Das Fortschreiben des Wortlauts schreibt ihn deshalb über **alle** Bereiche des Vorschlags, nicht nur über den ersten. Sonst laufen die Kopien auseinander, und „erste Marke lesen" und „letzte Marke lesen" geben verschiedene Antworten auf dieselbe Frage.
- **US-11.2** und **US-11.3** brauchen je einen Fall mit unmarkiertem Nutzertext mitten im Bereich — durch US-5.3 im Regelbetrieb erreichbar. Eine Operation auf dem ganzen Bereich statt auf den Marken bestünde die naive Fassung des Tests und vernichtete Nutzertext; das ist die Fehlerklasse, die die Aufgabenstellung prüft.
