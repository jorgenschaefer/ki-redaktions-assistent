# ADR-0004: Threads als einzige KI-Oberfläche

**Status:** Angenommen · 2026-08-18 · **teilweise zurückgestellt 2026-08-19**
**Kontext-Spec:** `specs/002-vorschlaege-der-ki-im-thread.md` (zuvor `001`)
**Hängt zusammen mit:** [ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)

> **Nachtrag 2026-08-19 — der ankerlose Dokument-Thread wird nicht gebaut.**
> Der Kern dieser Entscheidung gilt unverändert: die Seitenleiste ist die einzige
> KI-Oberfläche, jeder Vorschlag gehört zu genau einem Thread, und die Begründung
> reist mit der Änderung. Zurückgestellt ist allein der **ankerlose** Thread
> („Ganzes Dokument"). Unter der Abgabefrist wäre er ein zweiter Thread-Typ mit
> eigener Sortierregel, eigenem leeren Zustand und einer Zitatauflösung über das
> ganze Dokument statt über einen Anker — für eine Wirkung, die der Redakteur auch
> erreicht, indem er den ganzen Text markiert und diesen Thread kommentiert.
> Ein leerer Draft ist damit keine Sackgasse mehr, sondern wird begonnen, indem
> ein Wort geschrieben, markiert und der KI zum Ausbau gegeben wird
> (Spec 002, C-18). Die Zurückstellung samt Wiedereinstieg steht in
> [`specs/IDEAS.md`](../../specs/IDEAS.md) unter „Ankerloser Dokument-Thread".
>
> **Zwei weitere Konsequenzen unten sind überholt:**
> „Threads werden erledigt, nicht gelöscht" — Spec 002 kennt nur Löschen, und
> weil Verwerfen den festgeschriebenen Text unberührt lässt, kann Löschen kein
> geschriebenes Wort vernichten (Spec 002, US-5). Erledigen und Wiederöffnen
> liegen in `IDEAS.md`.
> „Der Quellen- und Metadaten-Bereich bleibt eine eigene Fläche (Spec 003)" —
> es gibt keine Spec 003. Gebraucht wird ein Ort für Quellen
> und Metadaten; die Thread-Seitenleiste ist er, und ein Thread,
> in dem nur der Redakteur geschrieben hat, ist die Quellenangabe. Eine eigene
> `Source`-Entität liegt in `IDEAS.md`.

## Kontext

Der Nutzer soll im Gespräch mit der KI an seinem Text arbeiten können.

Die naheliegende Umsetzung ist eine Chat-Spalte neben dem Editor. Sie hat aber ein Problem, das erst beim Durchspielen auffällt: Ein Chat ohne Textbezug zwingt den Nutzer, die Stelle zu beschreiben, um die es geht — *„im zweiten Absatz, der Satz über die Parkbetreiber"*. Genau das sollte die Oberfläche für ihn erledigen. Und die KI muss dieselbe Stelle raten.

Da die Vorschläge ohnehin dem Google-Docs-Modell folgen ([ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)), liegt die Kommentarfunktion als Gesprächsform nahe: Man markiert Text, kommentiert ihn, die KI antwortet im Thread und hängt Vorschläge an.

Offen blieb: Anweisungen zum **ganzen** Dokument („kürz das auf LinkedIn-Länge", „schreib mir einen Entwurf zu Stadtbäumen") haben keinen Anker.

## Entscheidung

**Ein Thread ist ein Thread, mit oder ohne Anker.** Eine Entität mit optionaler Range:

- **mit** Anker → ein Kommentar an einer Textstelle
- **ohne** Anker → das Gespräch über das ganze Dokument

Die Seitenleiste ist die **einzige** KI-Oberfläche. Der ankerlose Dokument-Thread steht fest an oberster Position und ist als „Ganzes Dokument" beschriftet; darunter stehen die verankerten Threads in Dokumentreihenfolge.

**Jeder Vorschlag gehört zu genau einem Thread.** Es gibt keine thread-losen Vorschläge — und weil die Begründung damit immer auf der Thread-Karte steht, liegen dort auch die Aktionen „Übernehmen" und „Verwerfen", nicht im Fließtext ([ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)).

**Je Draft existiert genau ein Dokument-Thread**, angelegt zusammen mit dem Draft, und er lässt sich nicht erledigen. _Er ist der einzige Zugang zur KI für einen leeren Draft; ließe er sich schließen, wäre ein frischer Draft eine Sackgasse._

## Betrachtete Alternativen

**Chat-Spalte plus separate Kommentar-Threads.** Verworfen. Zwei Oberflächen, die dieselbe Sache tun, und der Nutzer muss lernen, wann welche. Der einzige Vorteil ist, dass ein Prüfer, der „KI-Chat" wörtlich abhakt, sofort etwas Chat-Förmiges sieht — das ist ein Compliance-Argument, kein Produktargument.

**Ein Panel mit Tabs „Chat" und „Kommentare".** Verworfen. Löst das Compliance-Problem, kostet aber einen Tab-Wechsel mitten im Arbeitsfluss und behält die begriffliche Trennung bei, die es eigentlich aufzulösen gilt.

**Nur verankerte Kommentare, kein Dokument-Thread.** Verworfen. Anweisungen ohne Textbezug hätten keinen Ort, und ein leerer Draft ließe sich gar nicht befüllen.

## Konsequenzen

- **Ein Datenmodell statt zweier.** Threads, Nachrichten und Vorschläge existieren einmal; die Seitenleiste ist eine Liste mit einem angehefteten Element.
- **Compliance-Risiko, bewusst eingegangen.** Eine Prüfung, die „KI-Chat" als eigene Spalte erwartet, sieht keine. Abgefedert dadurch, dass der Dokument-Thread fest oben steht, sichtbar beschriftet ist und sich wie ein Chat verhält. Die README benennt die Entscheidung ausdrücklich.
- **Die Begründung reist immer mit der Änderung.** Weil jeder Vorschlag in einem Thread hängt, gibt es keine unerklärten Diffs — das ist die Grundlage für „verständliche Vorschläge" und für Vertrauen in die KI.
- **Threads werden erledigt, nicht gelöscht**, damit der Gesprächsverlauf nachvollziehbar bleibt. Das Erledigen verwirft die offenen Vorschläge des Threads; erneutes Öffnen stellt sie nicht wieder her. Diese Asymmetrie steht in den bekannten Einschränkungen.
- **Der Quellen- und Metadaten-Bereich der Aufgabenstellung ist hiervon unberührt** und bleibt eine eigene Fläche (Spec 003).
