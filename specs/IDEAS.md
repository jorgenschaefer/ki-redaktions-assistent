# IDEAS

Zurückgestelltes aus den Entwurfsgesprächen. Jeder Eintrag nennt das Problem, den Grund der Zurückstellung und was er berühren würde — genug, um ihn später ohne Archäologie wiederzubeleben.

Ein Eintrag hier ist nicht abgelehnt, sondern vertagt. `/discovery` liest diese Datei zu Beginn jedes Laufs.

---

## Zurückgestellt ohne Zieltermin

### Quellen als eigene Entität

**Problem:** Der Nutzer braucht einen Ort für Quellen und Metadaten. Die MVP-Spec erfüllt das mit der Thread-Seitenleiste: ein Thread, in dem nur der Redakteur geschrieben hat, **ist** eine an den Text geheftete Quellenangabe. Was fehlt, ist Struktur — Titel, URL und Notiz als Felder statt als Fließtext, und damit die Möglichkeit, Quellen zu listen, zu sortieren oder der KI gebündelt mitzugeben.

**Warum vertagt:** Die Anforderung ist von der Seitenleiste erfüllt; eine eigene Entität ist Ausbau, nicht Erfüllung. Vollständig unabhängig vom Kern, den die Aufgabenstellung höher bewertet.

**Würde berühren:** Eine zweite Fläche neben der Thread-Seitenleiste (Tab oder aufklappbarer Bereich); neue Entität `Source` am `Draft`-Aggregat; Erweiterung des KI-Kontexts um die hinterlegten Quellen; ggf. Verknüpfung einzelner Quellen mit Textstellen.

**Offene Frage für die Discovery:** Ist eine Quelle nur ein Eintrag (Titel + URL + Notiz), oder ist sie an eine Textstelle verankert wie ein Thread? Letzteres wäre eine dritte Nutzung derselben Range-Mechanik.

### Self-Check der KI

**Problem:** Die KI kann Vorschläge liefern, die formal unbrauchbar sind: `ae`/`oe`/`ue` statt echter Umlaute, LinkedIn-Posts über 3.000 Zeichen, erfundene Zahlen, unbelegte Tatsachenbehauptungen, schlechter deutscher Stil.

**Warum vertagt:** Bewusst nur eine Erweiterung; der Kern geht vor.

**Würde berühren:** Eine Prüfstufe zwischen Modellantwort und Anlegen der Suggestions; neuer Suggestion-Status oder ein Warnhinweis an der Vorschlagszeile; sichtbare Meldung, wenn eine Anforderung nicht erfüllbar ist, statt stillschweigender Übernahme. Setzt den Zeichenzähler voraus, der ebenfalls hier liegt.

### Entprelltes Autospeichern

**Problem:** Gespeichert wird beim Verlassen des Feldes, bei `visibilitychange`,
bei `beforeunload` und vor jedem KI-Aufruf. Wer tippt und dabei den Browser
verliert — Absturz, Stromausfall, geschlossener Laptop ohne sauberes Entladen —
verliert den angefangenen Absatz. Ein entprelltes Speichern während des Tippens
schlösse die Lücke.

**Warum vertagt:** Die Auslöser decken jeden realistischen Weg aus der Seite ab;
was bleibt, ist der Absturz. Der teure Teil ist nicht das Entprellen selbst,
sondern seine Wechselwirkung mit dem Vorschlagsmodell: die Anforderung war, dass ein
zwischenzeitliches Speichern **weder die Gruppierung von Vorschlägen noch den
festgehaltenen Wortlaut** verändert, und das ist mit gefälschten Zeitgebern zu
prüfen. Dieselbe Eingabefolge muss mit und ohne Speichern dasselbe ergeben.

**Würde berühren:** Den Schreibweg des Editors, US-2 der MVP-Spec, und die Tests, die
Speichern gegen Vorschlagsgruppierung stellen. Nicht das Datenmodell — die
Speicheroperation selbst gibt es bereits.

### Vorschlagen-Modus für den Menschen

**Problem:** Vorschläge kommen ausschließlich von der KI. Ein Redakteur, der einem Kollegen eine Änderung vorschlagen will statt sie anzuwenden — der Suggesting-Modus aus Google Docs — kann das nicht.

**Warum vertagt:** Er war in der abgelösten Spec 001 der einzige Erzeuger von Vorschlägen und dort unverzichtbar; sobald die KI dieselben Kommandos aufruft, ist er Komfort. Unter der Abgabefrist gestrichen, weil er einen Modus-Umschalter, ein eingabeabfangendes Plugin und die Ablehnung bei zwei berührten Vorschlägen gekostet hätte, ohne ein Pflichtmerkmal der Aufgabenstellung zu erfüllen.

**Würde berühren:** Eine Segmentsteuerung „Bearbeiten | Vorschlagen" in der Werkzeugleiste; ein Plugin, das Tasten- und Eingabeereignisse auf `suggestInsertText`/`suggestDeleteRange`/`suggestReplaceRange` abbildet; gesperrte Schaltflächen für Absatzumbruch, Zeichenformat und Aufzählung; eine Ablehnung, wenn eine Eingabe zwei offene Vorschläge berührt. **Nicht** die Kommandos selbst — die stehen und werden ohne Browser geprüft.

### Zeichenzähler gegen das Zielformat

**Problem:** Ein LinkedIn-Post hat 3.000 Zeichen. Nichts zeigt an, wie weit der Draft davon entfernt ist, und `committedText` — die Projektion ohne offene Einfügungen — entsteht bereits, wird aber nirgends angezeigt.

**Warum vertagt:** Reine Anzeige, kein Mechanismus. Unter der Frist gegen Vorführbarkeit des Kerns eingetauscht. Billig nachzurüsten, weil die Projektion steht.

**Würde berühren:** Den Kopfbereich der Editor-Seite; ein Limit je Zielformat. Voraussetzung für den Self-Check, der aus der Anzeige eine Durchsetzung machen würde.

### Threads erledigen und wieder öffnen

**Problem:** Ein Thread kann nur gelöscht werden. Wer den Gesprächsverlauf behalten, die Karte aber loswerden will, hat keine Wahl — die Seitenleiste wächst monoton.

**Warum vertagt:** Erledigen ist ein Flag und ein Filter, aber Wiederöffnen wirft die Frage auf, was mit den beim Erledigen verworfenen Vorschlägen geschieht; die abgelöste Spec 001 musste die Asymmetrie „Wiederöffnen stellt nichts wieder her" ausdrücklich als Einschränkung führen. Löschen ist ehrlicher und kostet nichts.

**Würde berühren:** `Thread.resolved`; einen Abschnitt „Erledigte anzeigen" in der Seitenleiste; die Regel, was Erledigen mit offenen Vorschlägen tut.

### Ankerloser Dokument-Thread

**Problem:** Jedes Gespräch hängt an einer markierten Stelle. Eine Anweisung zum ganzen Dokument — „kürz das auf LinkedIn-Länge" — braucht deshalb eine Markierung über den ganzen Text, und ein leerer Draft braucht den Umweg über ein einzelnes markiertes Wort (C-18).

**Warum vertagt:** ADR-0004 sieht ihn vor, aber er ist ein zweiter Thread-Typ mit eigener Sortierregel, eigenem leeren Zustand und einer Zitatauflösung über das ganze Dokument statt über einen Anker. Der Umweg über die Markierung liefert dieselbe Wirkung ohne zweiten Weg.

**Würde berühren:** `Thread` ohne `threadAnchor` und ohne `quotedText`; ein angehefteter Platz oben in der Seitenleiste; Zitatauflösung ohne Bereichsgrenze; die Regel, wohin ein Vorschlag ohne Anker gehört.

### Rückgängig nach dem Entscheiden eines Vorschlags

**Problem:** Übernehmen und Verwerfen sind endgültig. Ctrl-Z wirkt auf den Text, holt aber die entschiedene Vorschlagszeile nicht zurück.

**Warum vertagt:** Die Marken kämen über die Undo-Historie von allein zurück — Ticket 04 hat die Ausnahme für Historien-Transaktionen dafür bereits gebaut. Was fehlt, ist die Rücknahme des Statuswechsels an der Zeile daneben, die die Historie nicht mitführt. Das ist eine eigene Mechanik und war unter der Frist nicht bezahlbar.

**Würde berühren:** Eine Kopplung zwischen Undo-Historie und Vorschlagszeilen; die Frage, was ein Rückgängig über mehrere Entscheidungen hinweg bedeutet.

### Erstentwurf über mehrere Absätze

**Problem:** Ein Vorschlag liegt in genau einem Textblock (C-18). „Schreib mir einen Entwurf zu Stadtbäumen" liefert deshalb einen Absatz je Anfrage; einen mehrteiligen Text baut der Redakteur absatzweise zusammen.

**Warum vertagt:** Ein Einfügevorschlag ohne Zitat bräuchte eine zweite Zielregel — wo genau wird eingefügt? — und ein Vorschlag über Absatzgrenzen bräche die Blockgrenzen-Invariante C-4, an der die gesamte Prüfmechanik hängt. Eng verwandt mit „Vorschläge über Absatzgrenzen hinweg".

**Würde berühren:** Eine Strukturoperation im Vorschlagsmodell; die Ankerauflösung ohne Zitat; die Diff-Darstellung über mehrere Blöcke.

### Automatischer Retry bei nicht zuordenbarem Anker

**Problem:** Zitiert die KI einen Anker, der nicht vorkommt oder mehrfach vorkommt, geht der Vorschlag verloren — der Nutzer sieht nur „nicht zuordenbar" und muss selbst neu fragen.

**Warum vertagt:** Ein einzelner automatischer Nachfrageversuch („dein Zitat war mehrdeutig, zitiere mehr Kontext") ist billig und würde die Trefferquote spürbar heben, kostet aber eine zweite Runde im Request-Pfad und eine Abbruchbedingung. Für den ersten Wurf war die sichtbare Fehlermeldung wichtiger als die Rettung.

**Würde berühren:** Den KI-Request-Pfad (zweiter Aufruf mit Fehlerkontext), eine Obergrenze für Versuche, den Fehlerzustand im Thread.

### Vorschläge über Absatzgrenzen hinweg

**Problem:** Heute liegt ein Anker vollständig in einem Block. Die KI kann daher nicht vorschlagen, zwei Absätze zusammenzuziehen, einen Absatz zu teilen oder über eine Absatzgrenze hinweg umzuformulieren — alles plausible redaktionelle Eingriffe.

**Warum vertagt:** Die Blockgrenzen-Regel macht die Klartextprojektion und den Zielblock von `setBlockType` eindeutig und beseitigt eine ganze Klasse von Off-by-one-Fehlern in genau der Mechanik, die die Aufgabenstellung bewertet. Diese Eindeutigkeit war im ersten Wurf mehr wert als die zusätzliche Ausdruckskraft.

**Würde berühren:** Ankerauflösung und Projektionsregel; eine Operation für Blockstruktur (teilen/zusammenführen), die es heute nicht gibt; die Diff-Darstellung über Blockgrenzen.

### Nebenläufige Generierung über mehrere Threads

**Problem:** Heute sperrt eine laufende Anfrage die Eingabe in allen Threads eines Drafts. Wer an zwei Stellen gleichzeitig arbeiten will, wartet.

**Warum vertagt:** Zwei parallele Anfragen erzeugen Vorschläge gegen zwei verschiedene Dokument-Schnappschüsse, die dann gegeneinander abgebildet werden müssten. Der Aufwand stand in keinem Verhältnis zum Nutzen bei kurzen Drafts.

**Würde berühren:** Schnappschuss-Verwaltung pro Anfrage, Reihenfolge beim Einspielen zurückkommender Vorschläge, die Kurzliste offener Vorschläge im KI-Kontext.

### Vorgeschlagene Zeichenformatierung

**Problem:** Fett und Kursiv sind im Vorschlagen-Modus gesperrt. „Setz das in Kursiv" ist ein alltäglicher redaktioneller Eingriff, den weder Mensch noch KI vorschlagen kann — nur direkt anwenden.

**Warum vertagt:** Es gibt keine Marke dafür und keinen entsprechenden Operationstyp. Eine vorgeschlagene Formatierung ist eine Marke auf einer Marke, mit eigener Darstellung im Diff und eigener Übernehmen/Verwerfen-Semantik. Aufgefallen beim Zuschnitt von Spec 001.

**Würde berühren:** Eine fünfte Auszeichnung im Dokumentmodell; die Diff-Darstellung (wie zeigt man „soll kursiv werden"?); die Werkzeugleiste im Vorschlagen-Modus; einen neuen `SuggestionKind`.

### Vorgeschlagene Listenstruktur

**Problem:** Aufzählung ist im Vorschlagen-Modus gesperrt. „Mach daraus eine Liste" geht nicht als Vorschlag.

**Warum vertagt:** Eine Aufzählung ist ein umschließender Knoten (`bulletList > listItem > paragraph`), kein Attribut am Block. `blockTypeChange` kann sie nicht ausdrücken, und Übernehmen müsste Knoten erzeugen und Verwerfen sie wieder entfernen — eine Strukturoperation, die es im Modell nicht gibt. Eng verwandt mit „Vorschläge über Absatzgrenzen hinweg".

**Würde berühren:** Eine Strukturoperation im Vorschlagsmodell; die Klartextprojektion; die Diff-Darstellung über mehrere Blöcke.

### Zielformat nachträglich ändern

**Problem:** Ein Draft ist als redaktioneller Absatz angelegt und soll doch ein LinkedIn-Post werden. Heute: neu anlegen und Text kopieren.

**Warum vertagt:** Das Zielformat steuert System-Prompt und Zeichenzähler; ein Wechsel ist technisch trivial, aber es fehlte eine Bedienfläche und die Frage, ob bestehende Vorschläge dabei ungültig werden. Für den ersten Wurf unveränderlich gesetzt.

**Würde berühren:** Zielformat-Badge im Editor-Kopf wird zum Steuerelement; eine Regel für offene Vorschläge beim Wechsel.

### Granularitätsgrenze für Vorschläge

**Problem:** Nichts begrenzt heute die Ankerlänge auf einem nicht leeren Dokument. Ein einzelner `replace` über einen ganzen Absatz ist zulässig — formal ein gezielter Vorschlag, gefühlt ein Neuschreiben.

**Warum vertagt:** Die Zusage „schreibt nie neu" ist strukturell erfüllt (jede Änderung ist eine einzeln annehmbare Suggestion), und eine Längengrenze hätte einen willkürlichen Schwellenwert gebraucht. Aufgefallen im Cold-Read der Spezifikation.

**Würde berühren:** Validierung beim Anlegen der Suggestions; ggf. Aufforderung an die KI, groß geratene Vorschläge zu zerlegen.

### Dokumentweites „Alle übernehmen"

**Problem:** Heute gibt es Sammelaktionen nur je Thread. Nach einer Anweisung wie „kürz das auf LinkedIn-Länge" mit Vorschlägen quer durchs Dokument klickt man sich durch mehrere Threads.

**Warum vertagt:** Bewusst eng gehalten — eine dokumentweite Sammelaktion nimmt einzelne Vorschläge en bloc an und arbeitet damit gegen den Kerngedanken, dass jeder Vorschlag eine eigene Entscheidung ist.

**Würde berühren:** Editor-Kopfbereich; Reihenfolge und Umgang mit dabei veraltenden Vorschlägen.

### Zwei offene Tabs auf demselben Draft

**Problem:** Zwei Browser-Tabs auf demselben Draft überschreiben sich beim Autosave gegenseitig, ohne Warnung.

**Warum vertagt:** Als Einzelnutzer-Einschränkung deklariert statt gelöst. Eine echte Lösung ist Konfliktbehandlung und damit eine kleine Kollaborationsmechanik.

**Würde berühren:** Autosave-Protokoll (Versionszähler oder Zeitstempel am Draft), eine Konfliktmeldung in der Oberfläche.

### Demo-Modus als lauffähiger Betriebsmodus

**Problem:** Ohne API-Key sieht man nur die mitgelieferten Demo-Vorschläge; neue Anfragen sind gesperrt. Ein Prüfer ohne Anthropic-Zugang erlebt den KI-Teil nie live.

**Warum vertagt:** Bewusste Entscheidung gegen einen Demo-Modus — Ehrlichkeit über sofortige Vorführbarkeit, und ein stillschweigend eingesprungener Mock-Modus wäre schlimmer als eine klare Fehlermeldung. Der Fake-Provider existiert bereits für die Tests; ihn zum Produktmodus zu erheben wäre wenig Arbeit, falls die Abwägung anders ausfallen soll.

**Würde berühren:** Provider-Auswahl über `AI_PROVIDER`, ein dauerhaftes Kennzeichen in der Oberfläche, vorbereitete deutsche Antworten.

### Export

**Problem:** Der fertige Draft muss von Hand aus dem Editor kopiert werden; Formatierung geht dabei je nach Ziel verloren.

**Warum vertagt:** Kein Teil des Kerns und von der Aufgabenstellung nicht gefordert.

**Würde berühren:** Serialisierung des ProseMirror-Dokuments nach Markdown, HTML oder formatierter Zwischenablage; eine Aktion im Editor-Kopfbereich.

### Reichere Editor-Inhalte: Bilder, Links, Tabellen, Fußnoten

**Problem:** Für LinkedIn-Posts und kurze redaktionelle Absätze genügen Fett, Kursiv, Überschriften und Aufzählungen. Für längere Formate nicht.

**Warum vertagt:** Außerhalb der Formate, die dieses Produkt bedient.

**Würde berühren:** Tiptap-Extensions; die Klartextprojektion (wie zählt ein Bild, wie ein Link?) und damit die Ankerauflösung — kein rein additiver Schritt.

### Mobile Ausarbeitung

**Problem:** Das Layout bricht auf kleinen Bildschirmen nicht, ist dort aber nicht ausgearbeitet — insbesondere die zweispaltige Editor-Ansicht mit fester Seitenleiste.

**Warum vertagt:** Redaktionsarbeit an einem Draft ist Desktop-Arbeit.

**Würde berühren:** Seitenleiste als einblendbares Panel; Formatierungsleiste und Diff-Darstellung auf schmalen Viewports.

### Mehrbenutzerbetrieb und Echtzeit-Kollaboration

**Problem:** Redaktionelle Arbeit ist selten Einzelarbeit. Heute: ein lokaler Nutzer, keine Authentifizierung.

**Warum vertagt:** Weit außerhalb des Rahmens der Aufgabenstellung.

**Würde berühren:** Praktisch alles — Authentifizierung, Datenbankwechsel weg von SQLite, und vor allem die Vorschlagsmechanik, die dann fremde Änderungen genauso abbilden muss wie eigene. Immerhin: das gewählte Positions-Mapping ist genau die Mechanik, auf der kollaborative Editoren aufbauen, der Kern arbeitet dem also nicht entgegen.
