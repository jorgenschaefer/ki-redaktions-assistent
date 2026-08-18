---
id: 19
status: todo
depends_on: [18]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Textstellen kommentieren und im Thread antworten

## Satisfies
- **US-14.1** – Kommentieren erzeugt einen Thread mit Anker, Wortlaut und erster Nachricht
- **US-14.2** – bei leerer oder blockübergreifender Auswahl ist die Aktion nicht verfügbar
- **US-14.3** – die kommentierte Stelle ist im Text als Anker markiert
- **US-15.1** – eine nicht leere Nachricht erscheint am Ende des Verlaufs mit Zeitpunkt
- **US-15.2** – eine leere Nachricht bewirkt nichts
- **C-12** – das Antwortfeld ist per Tastatur erreichbar

## Preconditions
- Ticket 17 hat Karte, Seitenleiste und Sortierregel gebaut.
- Ticket 06 hat die Typen `Thread` und `Message` samt Zeilenspeicher bereitgestellt, einschließlich des Wortlauts am Kommentar-Thread.
- Ticket 04 hat die `threadAnchor`-Marke bereitgestellt und festgehalten, dass C-2 sie beim Setzen an bestehenden Text nicht entfernt.
- Ticket 11 hat die Persistenz von Threads und Nachrichten bereitgestellt.

## Touches
- Die Kommandoschicht aus Ticket 06, die um Kommentar-Threads und Nachrichten wächst.
- Die Karte aus Ticket 17, die Verlauf und Antwortfeld bekommt.
- Die Sortierregel aus Ticket 17, die Kommentar-Threads über die Position ihres Ankers einsortiert.
- Die Werkzeugleiste aus Ticket 12, die eine Aktion „Kommentieren" bekommt.

## Provides
- Das Kommando, eine Textstelle zu kommentieren — es legt Anker, Thread, Wortlaut **und erste Nachricht in einem Zug** an — und das Kommando, eine weitere Nachricht zu schreiben. Beide Transaktionen gehen **nicht in die Undo-Historie**.
- Den Nachrichtenverlauf auf der Karte, den Ticket 21 in der Ansicht erledigter Threads wiederverwendet.

## Out of scope
- Der Beitritt eines Vorschlags zu einem Kommentar-Thread und der Ankerverlust. Ticket 20.
- Erledigen und Wiederöffnen. Ticket 21.
- Ein ankerloser Dokument-Thread als Gesprächsfläche über das ganze Dokument. Er ist die KI-Oberfläche aus ADR-0004 und gehört zu Spec 002; ohne Gegenüber wäre er eine leere Chatfläche.
- Kommentare über Blockgrenzen hinweg. Ausgeschlossen wie Vorschläge über Blockgrenzen.
- Nachrichten bearbeiten oder löschen. Eine Nachricht ist nach dem Anlegen unveränderlich.
- Eine Abhängigkeit vom Modus. Kommentieren ist in **beiden** Modi verfügbar; weder US-14 noch US-7 machen es vom Vorschlagen-Modus abhängig, und eine erfundene Sperre wäre für den Nutzer sichtbar.

## Verification
- **Kommentieren ist nicht mit Rückgängig zurückzunehmen, und das muss ausdrücklich so gebaut sein.** Der Anker ist eine Dokumentänderung, Thread und Nachricht sind es nicht. Käme der Anker über die Historie zurück und die Zeile bliebe, stünde dauerhaft eine Karte „Textstelle gelöscht" über Text, der unverändert dasteht — nicht wegräumbar, weil Threads nicht gelöscht werden. Die Ankertransaktion wird deshalb aus der Historie herausgehalten, wie jede andere zeilenbezogene Aktion auch (Nachricht, Erledigt, Wieder öffnen). Ein Test kommentiert, drückt Rückgängig und prüft, dass Anker und Karte unverändert stehen. Die Einschränkung gehört in die README.
- **US-14.1 ist ein einziger Vorgang, kein zweistufiger.** Der Thread entsteht erst, wenn eine nicht leere Nachricht abgeschickt wird — „when ich … **einen nicht leeren Text abschicke**". Wer beim Klick auf „Kommentieren" schon Thread und Anker anlegt und danach das Schreibfeld fokussiert, hinterlässt beim Abbrechen einen verankerten Thread ohne Nachricht: das Autospeichern schreibt ihn, `reconcile` erhält ihn ausdrücklich, die Seitenleiste zeigt eine leere Karte, und Ticket 20 lässt Vorschläge daran andocken. Der Test bricht das Schreiben ab und prüft, dass nichts entstanden ist.
- **US-14.2** verlangt eine Aktion, die bei leerer Auswahl **sichtbar, aber nicht verfügbar** ist und sich erklärt. Ein Menü, das nur bei einer Auswahl erscheint, erfüllt das nicht — es gäbe dann nichts, was sich erklären könnte. Die Aktion gehört als dauerhafte Schaltfläche in die Werkzeugleiste; der Entwurf unter `docs/design/` zeigt sie noch nicht.
- Das Setzen des Ankers ist eine Änderung an **bestehendem** Text, keine Einfügung, und darf nicht von C-2 getroffen werden. Ticket 04 hält das fest; hier wird es an der echten Aktion nachgeprüft.
