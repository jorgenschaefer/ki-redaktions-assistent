---
id: 05
status: todo
depends_on: [04]
spec: ../specs/001-editor-und-vorschlaege.md
spec_hash: fcfce04fb471
---

# Den Text ohne die offenen Vorschläge projizieren

## Satisfies
- **C-7** – Klartextprojektion mit Blockgrenzen als Trenner

## Preconditions
- Ticket 04 hat die vier Auszeichnungen und den headless `EditorState` bereitgestellt.

## Touches
- Das Vorschlags-Modul aus Ticket 04.

## Provides
- `committedText` — der Text ohne offene Einfügungen und mit offenen Löschungen — sowie eine Bereichsvariante, die den Klartext eines Dokumentbereichs liefert. Ticket 08 vergleicht damit den festgehaltenen Wortlaut, Ticket 12 bildet damit den Zeichenzähler, und Spec 002 baut darauf ihren KI-Kontext.

## Out of scope
- **`proposedText`.** Die Spec führt die Gegenprojektion im Glossar, aber kein Kriterium dieser Spec zeigt eine Vorschau und kein Ticket konsumiert sie. Sie entsteht, wenn ein Aufrufer sie braucht.
- Die Umkehrung Offset → Position. Kein Kriterium dieser Spec braucht sie; Spec 002 wird sie für die Zitatauflösung bauen.

## Verification
- **C-7** wird an den drei Beispielen der Spec festgenagelt, bevor Code entsteht: `["A", "", "B"] → "A\n\nB"`, `[""] → ""`, Liste mit zwei Punkten → `"x\ny"`. Blockgrenzen sind Trenner, nicht Abschlüsse.
- Die Bereichsvariante lässt offene Einfügungen aus. Sonst vergiftete bei einem `replace` die eigene Einfügung den Wortlaut seiner Löschung, und der Vorschlag wäre von Geburt an veraltet.
