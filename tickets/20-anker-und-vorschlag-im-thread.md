---
id: 20
status: todo
depends_on: [19]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Vorschläge an einen Kommentar hängen und verlorene Textstellen kenntlich machen

## Satisfies
- **US-8.10** – ein Vorschlag im Anker eines offenen Kommentar-Threads gehört zu diesem Thread
- **US-17.1** – ein Thread ohne Anker bleibt, zeigt seinen Wortlaut und rutscht ans Ende
- **US-17.2** – ohne Anker wird die Sprungfunktion nicht angeboten
- **US-6.3** – nach dem Neuladen stehen Text, Diff, Karten, Nachrichten und Zustände wie vorher

## Preconditions
- Ticket 19 hat Kommentar-Threads, ihren Anker, ihren gespeicherten Wortlaut und den Nachrichtenverlauf gebaut.
- Ticket 09 hat die Zuordnungsregel bereitgestellt, die hier erweitert wird.
- Ticket 11 hat `reconcile` bereitgestellt, das einen ankerlosen Kommentar-Thread ausdrücklich erhält.
- Ticket 17 hat die Sortierregel bereitgestellt.

## Touches
- Die Zuordnungsregel aus Ticket 09, die zusätzlich prüft, ob die Bearbeitung vollständig in einem offenen Kommentar-Anker liegt.
- Die Karte und die Sortierregel aus Ticket 17, um den ankerlosen Zustand.

## Provides
- Die Regel, dass ein **Textvorschlag** innerhalb eines offenen Kommentar-Ankers diesem Thread beitritt statt einen impliziten anzulegen — der einzige Weg, auf dem in dieser Spec ein Thread mehr als einen Vorschlag trägt, und damit die Voraussetzung für die Sammelaktionen in Ticket 21.
- Die Erkennung des Ankerverlusts und den ankerlosen Kartenzustand.

## Out of scope
- Erledigen und Wiederöffnen. Ticket 21.
- Sammelaktionen. Ticket 21 — dieses Ticket schafft nur die Voraussetzung.
- Ein Blockart-Vorschlag tritt nie einem Kommentar-Thread bei (Ticket 10), sondern bekommt immer seinen impliziten.

## Verification
- **Der Wortlaut kommt von der Zeile, nicht von der Marke.** Wenn US-17.1 greift, ist die Marke mit ihrem Text gelöscht. Ticket 06 führt den verankerten Wortlaut deshalb an der `Thread`-Zeile — der einzige Wert dieses Features, der seine Auszeichnung überleben muss (Spec, Abschnitt *Zustandshaltung*).
- **Ankerlos heißt hier eindeutig „Textstelle gelöscht".** Erledigen lässt den Anker seit US-16.1 stehen, also gibt es keinen zweiten Weg in die Ankerlosigkeit und keine Fallunterscheidung. _Ein früherer Zuschnitt entfernte den Anker beim Erledigen und brauchte dafür ein Unterscheidungsfeld an der Zeile; es entfällt._
- Der Ankerverlust betrifft **nur** Kommentar-Threads. Ein impliziter Thread hat keinen eigenen Anker; sonst läse sich seine Karte nach dem erfolgreichen Übernehmen eines Löschvorschlags als „Textstelle gelöscht".
- **US-6.3** wird erst hier prüfbar, weil erst jetzt alles existiert, was das Kriterium aufzählt. Der Test lädt einen Draft neu, der von jedem davon ein Exemplar trägt — Text, Diff, Karten, Nachrichten und einen Vorschlag im Zustand „Text geändert".
