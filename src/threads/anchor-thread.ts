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
  // Eine leere Spanne trüge keine Marke: der Thread hätte von seinem ersten Augenblick an
  // keine markierte Stelle, und niemand könnte sagen, wozu er gehört.
  if (place.to <= place.from) throw new RangeError('Eine leere Auswahl lässt sich nicht verankern.')

  const id = crypto.randomUUID()
  const anchor = state.schema.marks.threadAnchor.create({ threadId: id })

  const transaction = anchorTransaction(state)
  transaction.addMark(place.from, place.to, anchor)

  return { transaction, thread: { id, quotedText: committedText(state.doc, place) } }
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
