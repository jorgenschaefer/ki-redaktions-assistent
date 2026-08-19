---
id: 04
status: done
depends_on: [01]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Vorschläge als Marken im Dokument auszeichnen

## Satisfies
- **US-5.3** – im Bearbeiten-Modus getippter Text innerhalb eines Vorschlags bleibt unmarkiert
- **C-2** – Marken werden aus Inhalt entfernt, dessen Transaktion weder den Modul- noch den Historien-Marker trägt
- **C-3** – `transformPasted` entfernt Vorschlags- und Ankermarken
- **C-4** – `excludes: ''` und `inclusive: false`
- **C-5** – Invariante: ein Block, ein Bereich, keine Fremdmarken, keine Doppelmarkierung

## Preconditions
- Ticket 01 hat Tiptap und die geteilte Extension-Liste mit den gewöhnlichen Inhalten angelegt.

## Touches
- Die geteilte Extension-Liste aus Ticket 01. `blockTypeChange` ist ein Attribut an **den bestehenden** Absatz- und Überschriften-Knoten, kein neuer Knoten.

## Provides
- Die vier Auszeichnungen aus ADR-0003, **mit den Angaben, die sonst neben dem Dokument lägen**:
  - `insertion` — Mark, trägt die Vorschlagskennung.
  - `deletion` — Mark, trägt die Vorschlagskennung **und den bei der Erzeugung festgehaltenen Wortlaut**.
  - `blockTypeChange` — Node-Attribut, trägt Kennung, **Ausgangsblockart** und Zielblockart.
  - `threadAnchor` — Mark, trägt allein die Thread-Kennung; ebenfalls `inclusive: false`, damit „vollständig im Anker" in Ticket 20 eine scharfe Grenze hat. Den verankerten Wortlaut führt die `Thread`-Zeile (Ticket 06), weil er seine Marke überleben muss; eine zweite Kopie an der Marke hätte keinen Abnehmer und keine Vorrangregel.
  _Why: Wortlaut und Ausgangsblockart entscheiden über „Text geändert" und dürfen deshalb nicht in einem Speicher liegen, der beim Rückgängig nicht mitläuft. Im Dokument führt die Undo-Historie sie kostenlos mit — dieselbe Begründung, aus der ADR-0003 die Positionen ins Dokument gelegt hat._
- Das `toDOM` der vier Auszeichnungen in seiner unformatierten Fassung: `<del>` und `<ins>` als Elemente. Ticket 16 gibt ihnen Gestaltung und `aria-label` und beansprucht dafür C-11.
- Ein ProseMirror-Plugin mit den drei Invarianten: Marken-Einstellungen, Entfernen von Marken aus fremd eingefügtem Inhalt **mit Ausnahme der Undo-Historie**, Paste-Bereinigung.
- **Einen Weg, einen vollständig bestückten `EditorState` ohne Browser zu bauen** — Schema *und* alle Plugins dieses Moduls, ohne Tiptaps `Editor`, der ein DOM verlangt. Jede Mechanik-Prüfung der Tickets 05 bis 11, 19 und 21 steht darauf, ebenso der Node-Seed in Ticket 22. Ohne ihn laufen jene Tests gegen einen State, in dem C-2 und C-3 schlicht fehlen, und bestehen falsch.
- Eine Invarianten-Prüffunktion zu C-5, die die Mechanik-Tests nach jeder Änderung an Auszeichnungen aufrufen. Sie deckt **auch das `blockTypeChange`-Attribut** ab: je Vorschlagskennung genau ein Block, und kein Attribut ohne zugehörige Zeile. C-5 ist über Marken formuliert, und ein Blockart-Vorschlag hat keine — eine Prüffunktion, die nur Marken sieht, bliebe grün, während ein Blockwechsel das Attribut verdoppelt oder verschluckt.

## Out of scope
- Die Projektionen. Ticket 05.
- Jedes Kommando. Ticket 06.
- Die Diff-Darstellung. Ticket 16.
- Eine fünfte Auszeichnung für vorgeschlagene Zeichenformatierung oder Listenstruktur — zurückgestellt.

## Verification
- **C-2** braucht zwei Tests: Tippen im Bearbeiten-Modus erzeugt unmarkierten Text, **und** eine Transaktion der Undo-Historie stellt markierten Text mitsamt Marken **und deren Attributen** wieder her. Ohne den zweiten sind Ticket 08 und Ticket 18 nicht erfüllbar. `prosemirror-history` veröffentlicht seinen Plugin-Schlüssel nicht; die Erkennung ist zu belegen, nicht zu vermuten, und ihr Beleg ist genau dieser Test.
- **„Eingefügter Inhalt" ist scharf zu fassen: die von den Step-Maps der Transaktion tatsächlich geänderten Bereiche, plus die Attribute eines dabei ersetzten Knotens** — nicht der umgebende Block. Der Unterschied ist nicht theoretisch: eine Blockart-Änderung im Bearbeiten-Modus ist ein `ReplaceAroundStep` mit neuem Knoten. Unter der weiten Lesart verlöre dieser Block **alle** `insertion`-, `deletion`- und `threadAnchor`-Marken: Vorschläge verschwänden lautlos, und ein Thread meldete „Textstelle gelöscht", während sein Text dasteht. Ein Test setzt in einem Block eine Löschung und einen Anker, wechselt im Bearbeiten-Modus die Blockart und prüft, dass beide unversehrt sind.
- **C-2 gilt für eingefügten *Inhalt*.** Eine Marke an bestehenden Text zu hängen — was Ticket 19 beim Kommentieren tut — ist keine Einfügung und darf nicht davon getroffen werden. Ein Test hält das fest, sonst verschwindet ein frisch gesetzter Anker sofort wieder.
- **C-4** wird gegen zwei `deletion`-Marken verschiedener Vorschläge über demselben Text geprüft. Im Produkt unerreichbar, aber Spec 002 kann den Zustand erzeugen.

## Record
**Commit:** e830c14

**Reviews:**
- **Quality review** gelaufen, Befunde behoben: die geteilte Plugin-Liste als
  einzige Quelle für Editor und kopflosen Zustand, dazu drei ungepinnte
  Verhalten — Ankerentfernung, mehrstufiges Mapping, Mapping über die
  angehängte Transaktion eines fremden Plugins. Alle drei mutationsgeprüft.
- **Code review** gelaufen, beide Blocker behoben und gepinnt: B1 — die
  Bereichszuordnung ließ die Auszeichnung einer späteren, ausgenommenen
  Transaktion mitfressen; die Bereiche werden jetzt eng abgebildet. B2 — dass
  der Editor die Plugins wirklich bekommt, war nicht belegt; ein echter
  Tiptap-Editor in jsdom belegt es. Dazu S1 und S3–S7.
- **Die bestätigende zweite Coderunde ist nicht mehr gelaufen** — die Sitzung
  lief in ihr Fünf-Stunden-Limit (Reset 14:30). Der Stand danach ist
  `npm run check` grün: Typen, Linter, 208 Tests. Was diese Runde noch gefunden
  hätte, ist offen; die Blockerbefunde selbst waren behoben und gepinnt, bevor
  sie ausblieb.

**Unresolved:**
- **Das Entscheidungsprotokoll dieses Tickets ist verloren.** Es lebte im
  Kontext der abgebrochenen Sitzung und wurde nicht fortlaufend in die Datei
  geschrieben. Die Bauentscheidungen sind nur noch im Transkript nachlesbar:
  `/tmp/loop-001-editor-und-vorschlaege-20260819-123159/04-vorschlaege-als-marken.jsonl`.
  Dieser Eintrag ist von Hand ergänzt, nicht von der bauenden Sitzung.
- **Ein veraltetes Duplikat von `extensions.ts` lag nach den
  Mutationsexperimenten des Review-Agenten in `src/suggestions/`** und wurde
  entfernt. Prüfenswert, ob weitere Rückstände solcher Experimente im Baum
  liegen — der Agent arbeitet in Kopien, hat hier aber in den Baum geschrieben.
