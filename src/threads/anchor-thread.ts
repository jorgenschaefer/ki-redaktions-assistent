/**
 * Das Kommando, das einen Thread über einer Spanne verankert: es setzt die Ankermarke und
 * hält den Wortlaut fest, mit dem der Thread von da an beschriftet ist.
 *
 * Es gibt seine Transaktion heraus statt des fertigen Zustands, weil der Editor sie an seine
 * Ansicht schicken muss; wer ohne Browser prüft, wendet sie selbst an.
 */
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { committedText } from '@/suggestions/committed-text'
import { suggestionCommandMeta } from '@/suggestions/suggestion-markup-guard'
import type { DocumentRange } from '@/suggestions/suggestion-range'

/**
 * Die Kennung entsteht hier und steht damit in der Marke, bevor es eine Thread-Zeile gibt —
 * dieselbe Reihenfolge wie beim Vorschlag.
 */
export type AnchoredThread = { id: string; quotedText: string }

/**
 * Der verankerte Wortlaut ist die Klartextprojektion über die Spanne und nicht ihr roher
 * Text: liegt eine offene Einfügung darin, gehört deren nie festgeschriebener Text nicht
 * dazu — der Thread trüge sonst ein Zitat, das im Dokument so nie stand.
 */
export function anchorThread(
  state: EditorState,
  place: DocumentRange,
): { transaction: Transaction; thread: AnchoredThread } {
  if (!canAnchorThread(state, place)) {
    throw new RangeError('Eine Auswahl ohne festgeschriebenen Text lässt sich nicht verankern.')
  }

  const id = crypto.randomUUID()
  const anchor = state.schema.marks.threadAnchor.create({ threadId: id })

  const transaction = anchorTransaction(state)
  transaction.addMark(place.from, place.to, anchor)

  return { transaction, thread: { id, quotedText: committedText(state.doc, place) } }
}

/**
 * Ob sich über dieser Spanne verankern lässt: nur wo festgeschriebener Text steht, über den
 * sich reden ließe. Ohne ihn hätte der Thread nichts als einen leeren Wortlaut — die Karte
 * stünde ohne Kopf da, und seine markierte Stelle hielte kein Zeichen, in dem ein Zitat
 * aufginge. Darunter fallen die leere Auswahl, die Auswahl ganz unter einer offenen Einfügung
 * und die, von der nach dem Weglassen des Eingefügten nichts als Leerraum bliebe.
 *
 * Gemessen wird ohne Leerraum, weil die Projektion an jede Blockgrenze einen Zeilenumbruch
 * setzt: eine Auswahl, die außer der Grenze nichts Festgeschriebenes deckt, trüge sonst einen
 * Wortlaut aus einem bloßen Umbruch — einen Namen, den die Vorlesehilfe wie keinen behandelt.
 *
 * Die Oberfläche fragt damit vorher, das Kommando misst dieselbe Regel und lehnt sonst ab.
 */
export function canAnchorThread(state: EditorState, place: DocumentRange): boolean {
  return committedText(state.doc, place).trim() !== ''
}

/**
 * Nimmt dem Dokument den Anker eines Threads. Entfernt wird die Marke **dieses** Threads und
 * nicht die Markenart: Anker dürfen einander überlappen, und die Art nähme dem Nachbarn
 * seinen Anker gleich mit.
 *
 * Der Text bleibt dabei unberührt — deshalb kann das Löschen eines Threads kein Wort
 * vernichten.
 */
export function removeThreadAnchor(state: EditorState, threadId: string): Transaction {
  const anchor = state.schema.marks.threadAnchor.create({ threadId })
  const transaction = anchorTransaction(state)
  transaction.removeMark(0, state.doc.content.size, anchor)

  return transaction
}

/**
 * Die gemeinsame Grundlage beider Kommandos.
 *
 * Der Marker sagt: diese Transaktion verantwortet ihre Auszeichnungen selbst. Ohne ihn nähme
 * die Markenbereinigung dem Anker seine Marke wieder ab, sobald das Verankern je Inhalt
 * einfügte.
 *
 * Aus der Undo-Historie bleibt sie heraus, weil die Karte in der Seitenleiste die Historie
 * nicht kennt: Rückgängig nähme dem Dokument den Anker und ließe die Karte stehen, oder holte
 * den Anker eines gelöschten Threads zurück, dessen Karte fort ist. In beiden Fällen stünde
 * eine Auszeichnung im Text, zu der es keine Zeile gibt.
 */
function anchorTransaction(state: EditorState): Transaction {
  return state.tr.setMeta(suggestionCommandMeta, true).setMeta('addToHistory', false)
}
