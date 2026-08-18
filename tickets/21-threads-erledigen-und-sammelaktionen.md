---
id: 21
status: todo
depends_on: [20]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Threads erledigen und Vorschläge eines Threads sammelweise entscheiden

## Satisfies
- **US-16.1** – Erledigen verwirft offene Vorschläge und nimmt den Thread aus der Standardansicht; der Anker bleibt
- **US-16.2** – „Erledigte anzeigen" zeigt sie mit Verlauf und der Aktion „Wieder öffnen"
- **US-16.3** – Wiederöffnen zeigt Verlauf und Anker wieder, stellt aber keine verworfenen Vorschläge wieder her
- **US-18.1** – Sammelaktion entscheidet alle offenen Vorschläge des Threads in einer Transaktion
- **US-18.2** – „Alle übernehmen" überspringt veraltete Vorschläge und nennt ihre Zahl
- **US-18.3** – bei höchstens einem offenen Vorschlag werden die Sammelaktionen nicht angeboten
- **C-12** – Sammelaktionen und „Erledigt" sind per Tastatur erreichbar

## Preconditions
- Ticket 20 hat den Beitritt eines Vorschlags zu einem Kommentar-Anker bereitgestellt — ohne ihn trüge kein Thread je mehr als einen Vorschlag.
- Ticket 18 hat Statusableitung und Veralten-Zustand der Karte bereitgestellt.
- Ticket 07 hat die Ablehnungsart bereitgestellt, die die Sammelaktion auswertet.
- Ticket 06 hat am `Thread` das `resolved`-Kennzeichen bereitgestellt.

## Touches
- Die Kommandoschicht aus den Tickets 06, 07 und 19.
- Die Aktionsleiste der Karte und die Seitenleiste aus Ticket 17.
- Die Ankerdekoration aus Ticket 16, die den Anker eines erledigten Threads nicht mehr hervorhebt.

## Provides
- Sammelaktion und Erledigen wenden den Entscheidungsschritt aus Ticket 07 mehrfach auf **eine** Transaktion an, sodass auch die en bloc verworfenen Vorschläge ihren Protokollschnappschuss bekommen. Ein Test prüft das für beide Wege — es sind die einzigen, auf denen US-11.6 garantiert etwas anzeigt.
- Die Sammelkommandos, die ein Ergebnis liefern, das übersprungene Vorschläge zählt — eine nackte Transaktion könnte nicht sagen, dass sie etwas nicht angewendet hat.

## Out of scope
- Eine dokumentweite Sammelaktion über alle Threads. In den Non-Goals ausgeschlossen, zurückgestellt.
- Verworfene Vorschläge beim Wiederöffnen wiederherstellen. Bewusste Asymmetrie; sie steht in den bekannten Einschränkungen der README.
- **Erledigen für implizite Threads.** „Erledigt" erscheint nur auf Kommentar-Karten. Ein impliziter Thread verschwindet ohnehin, sobald sein Vorschlag entschieden ist (US-11.7); eine zweite Art, ihn loszuwerden, wäre eine erfundene Bedienung.
- Threads löschen. Threads werden erledigt, damit der Verlauf nachvollziehbar bleibt.

## Verification
- **Erledigen lässt den Anker im Dokument stehen.** Es setzt `resolved` an der Zeile und verwirft die offenen Vorschläge; die Karte verschwindet aus der Standardansicht, die Ankerstelle wird nur nicht mehr hervorgehoben. Damit hat Erledigen genau eine Umkehrung — „Wieder öffnen" —, und `resolved` braucht keine Rücknahme durch Rückgängig. _Ein früherer Zuschnitt entfernte den Anker; dann meldete jeder wieder geöffnete Thread „Textstelle gelöscht", und das Kennzeichen hätte beim Rückgängig zurückwandern müssen, was ein Zeilenwert nicht kann._
- **Rückgängig unmittelbar nach dem Erledigen** nimmt zurück, was im Dokument geschah — die verworfenen Vorschläge kehren zurück. Der Thread bleibt `resolved`; er ist über „Erledigte anzeigen" erreichbar und zeigt die Vorschläge nach dem Wiederöffnen. Das ist der einzige Weg, auf dem sich ein Erledigen versehentlich zurückholen lässt, und er ist widerspruchsfrei.
- **US-18.2** ist die Stelle, an der eine Sammelaktion die zentrale Zusage verletzen könnte. Der Test setzt einen Thread mit zwei offenen Vorschlägen auf, einer davon veraltet, und prüft beides: der veraltete ist **nicht** angewendet, und der Hinweis nennt die Zahl. Eine Sammelaktion, die still einen veralteten Vorschlag anwendet, besteht jeden Test, der nur den Erfolgsfall prüft.
- **US-18.1** ist **eine** Transaktion, nicht eine Schleife über Einzelkommandos: ein einziges Rückgängig nimmt die gesamte Aktion zurück.
