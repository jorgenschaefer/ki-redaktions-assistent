# ADR-0002: Rich-Text-Editor — Tiptap auf ProseMirror

**Status:** Angenommen · 2026-08-18
**Kontext:** die Spezifikationen des Laufs (mit ihrer Erledigung gelöscht)
**Hängt zusammen mit:** [ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)

## Kontext

Der Editor ist die schwerste und am schwersten austauschbare Abhängigkeit des Projekts. Da ein Vorschlag ausgezeichneter Text im Dokument ist ([ADR-0003](0003-vorschlaege-als-auszeichnung-im-dokument.md)), stellt die Vorschlagsmechanik vier Anforderungen an ihn:

1. **Ein erweiterbares Schema mit eigenen Marken und Knoten-Attributen.** `insertion`, `deletion`, `threadAnchor` und `blockTypeChange` müssen erstklassige Bestandteile des Dokuments sein, nicht eine Overlay-Schicht daneben — sonst gibt es wieder zwei Wahrheiten über dieselbe Stelle.
2. **Feine Kontrolle über das Verhalten dieser Marken.** `excludes`, `inclusive`, `toDOM` und der Umgang mit eingefügtem Inhalt müssen einstellbar sein. Die Voreinstellungen sind für diesen Anwendungsfall alle falsch (ADR-0003, *Fallen*).
3. **Ein Eingriffspunkt vor dem Anwenden jeder Transaktion.** `appendTransaction` und `transformPasted` tragen drei Invarianten, ohne die die Mechanik lautlos falsch wird.
4. **Ein Dokumentmodell, das ohne Browser lebt.** Die Mechanik-Tests und der serverseitige `reconcile` arbeiten auf `EditorState` und `Node` ohne DOM.

Zusätzlich braucht das Produkt gewöhnliche Editor-Ergonomie: Fett, Kursiv, Überschriften, Listen, Platzhalter, Formatierungsleiste.

## Entscheidung

**Tiptap 3 auf ProseMirror.** Die Vorschlags- und Kommentarmechanik entsteht als eigenes ProseMirror-Plugin plus eigene Tiptap-Extensions für die vier Auszeichnungen. Tiptap liefert Extension-Gerüst, Standardformatierung und Toolbar-Anbindung; ProseMirror liefert Schema, Marken, Transaktionen und die Undo-Historie.

**Das Schema entsteht aus einer geteilten Extension-Liste** in einem Modul ohne `'use client'`, aus der Editor, Server und Tests über `getSchema(extensions)` dasselbe `Schema` ableiten.

_Dieser letzte Punkt ist kein Detail: **Tiptap hat keine `schema`-Option.** Es leitet sein Schema aus der Extension-Liste ab. Ein von Hand gebautes `prosemirror-model`-`Schema` nimmt es nicht entgegen, und ein zweites daneben zu bauen erzeugt genau die Divergenz, die zu vermeiden der ganze Zweck ist._

## Betrachtete Alternativen

**Reines ProseMirror ohne Tiptap.** Knapp verworfen. Plugin-Code schreiben wir ohnehin selbst, und Tiptap steht dem nicht im Weg — es reicht die rohe Editor-Instanz durch und akzeptiert registrierte ProseMirror-Plugins direkt. Was Tiptap zusätzlich liefert, sind die Standard-Extensions und die Toolbar-Anbindung, die wir sonst von Hand bauen. Bei 2–3 Tagen Budget ist das gesparte Zeit an einer Stelle, an der Eigenbau nichts beweist.

**Lexical.** Verworfen. Sein Modell für eingebettete Auszeichnungen sind Decorator-Knoten — echte Knoten im Baum —, was gegen eine Marken-Darstellung arbeitet (Anforderung 1), und die Kontrolle über Markenverhalten beim Einfügen ist deutlich indirekter (Anforderung 2).

**Slate.** Verworfen, aber es war das ernsthafteste Gegenangebot. Slates operationsbasiertes Modell kennt Text-Properties, die Anforderung 1 tatsächlich bedienen könnten. Ausschlaggebend waren das dünnere Ökosystem und die fehlende Erprobung dort, wo Auszeichnungen Nutzereingaben überleben müssen.

**Contenteditable von Hand.** Nicht ernsthaft erwogen.

**Tiptap Pro Comments-Extension.** Verworfen, weil kostenpflichtig — und ohnehin unpassend: unsere Threads tragen Vorschläge, nicht nur Text.

## Konsequenzen

- **Die gesamte Vorschlagsmechanik ist an ProseMirrors Schema- und Markensystem gekoppelt.** Ein Editorwechsel wäre kein Austausch einer Komponente, sondern eine Neuimplementierung von ADR-0003. Das ist die bewusst eingegangene Kopplung: Austauschbarkeit gegen erprobte Mechanik an der Stelle, an der Korrektheit zählt.
- **Die vier Anforderungen sind vier ProseMirror-Kernkonzepte.** Es gibt an dieser Stelle keinen Eigenbau und damit auch keine eigene Fehlerquelle in der Positionsverwaltung.
- **Threads und ihre Anker bauen wir selbst.** Das ist ohnehin nötig, weil unsere Threads Vorschläge tragen.
- **Tiptap 3 ist eine Schicht mit eigener Versionsdynamik.** Ein Major-Upgrade kann Plugin-Einbindungspunkte berühren. Für die Laufzeit dieses Projekts irrelevant, für eine Weiterführung ein Wartungsposten.
- **Die geteilte Extension-Liste ist eine Bauvorschrift, keine Empfehlung.** Sie darf keine Client-Direktive tragen, weil der Server sie importiert.
