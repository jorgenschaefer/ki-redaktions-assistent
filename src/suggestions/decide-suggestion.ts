/**
 * Die Kommandos, mit denen ein Vorschlag entschieden wird. Sie wirken auf die
 * **Auszeichnungen** und nicht auf den Bereich: unmarkierter Nutzertext im Inneren eines
 * Vorschlags bleibt in jedem Fall unangetastet.
 *
 * Sie sind dokumentrein — sie bekommen einen `EditorState` und eine Vorschlagskennung und
 * kennen keine Datenbankzeile. Ob ein Vorschlag noch zu entscheiden ist, sagen allein seine
 * Auszeichnungen im Dokument.
 */
import type { Mark, Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { blockNodeFor, targetableBlockKindAt } from './block-kind'
import type { DecisionSnapshot } from './suggestion'
import { findSuggestionKind, type SuggestionKind } from './suggestion-kind'
import type { BlockTypeChange } from './suggestion-markup'
import { suggestionCommandMeta } from './suggestion-markup-guard'

/**
 * Der Schnappschuss kommt mit zurück, weil die Transaktion die Auszeichnungen entfernt: wer
 * ihn erst danach bauen wollte, hätte nichts mehr, woraus.
 */
/**
 * `not-pending` heißt: im Dokument steht keine Auszeichnung dieser Kennung — der Vorschlag ist
 * entschieden, oder es gab ihn nie. `block-in-list-item` trifft allein das Übernehmen: der
 * Block ist inzwischen eingerückt, und dort gibt es keine Zielart. Verworfen werden kann er
 * weiterhin.
 */
export type SuggestionDecisionOutcome =
  | { ok: true; transaction: Transaction; decision: DecisionSnapshot }
  | { ok: false; rejection: 'not-pending' | 'block-in-list-item' }

/**
 * Übernehmen heißt: der gelöschte Text geht, der eingefügte bleibt und verliert seine Marke.
 */
export function acceptSuggestion(
  state: EditorState,
  suggestionId: string,
): SuggestionDecisionOutcome {
  return decide(state, suggestionId, {
    removed: 'deletion',
    kept: 'insertion',
    setsBlockType: true,
  })
}

/**
 * Verwerfen ist dieselbe Bewegung andersherum: der nie festgeschriebene Einfügetext geht, der
 * bestehende bleibt. Deshalb kann Verwerfen kein geschriebenes Wort vernichten.
 */
export function rejectSuggestion(
  state: EditorState,
  suggestionId: string,
): SuggestionDecisionOutcome {
  return decide(state, suggestionId, {
    removed: 'insertion',
    kept: 'deletion',
    setsBlockType: false,
  })
}

/**
 * Worin sich die beiden Entscheidungen unterscheiden: welche Marke ihren Text mitnimmt,
 * welche allein verschwindet, und ob die vorgeschlagene Blockart gesetzt wird. Ein verworfener
 * Blockart-Vorschlag lässt dem Block die Art, die er **heute** hat — nicht die, mit der er
 * einmal angelegt wurde.
 */
type Decision = {
  removed: 'deletion' | 'insertion'
  kept: 'deletion' | 'insertion'
  setsBlockType: boolean
}

function decide(
  state: EditorState,
  suggestionId: string,
  { removed, kept, setsBlockType }: Decision,
): SuggestionDecisionOutcome {
  // Ohne Auszeichnung im Dokument steht nichts mehr zur Entscheidung: der Vorschlag ist
  // bereits entschieden, oder es gab ihn nie.
  const kind = findSuggestionKind(state.doc, suggestionId)
  if (!kind) return { ok: false, rejection: 'not-pending' }

  const blockTypeChange = findBlockTypeChange(state.doc, suggestionId)
  const inside = blockTypeChange ? blockTypeChange.position + 1 : null

  if (setsBlockType && inside !== null && !targetableBlockKindAt(state.doc, inside)) {
    return { ok: false, rejection: 'block-in-list-item' }
  }

  const decision = snapshotOf(state.doc, suggestionId, kind)
  const transaction = decisionTransaction(state)

  if (blockTypeChange && inside !== null) {
    transaction.setNodeAttribute(blockTypeChange.position, 'blockTypeChange', null)

    if (setsBlockType) {
      const { type, attrs } = blockNodeFor(state.schema, blockTypeChange.change.to)
      transaction.setBlockType(inside, inside, type, attrs)
    }
  }

  for (const span of markedSpans(state.doc, suggestionId, kept)) {
    transaction.removeMark(span.from, span.to, span.mark)
  }

  // Von hinten nach vorn: eine Löschung verschiebt alles hinter sich, nicht das davor.
  for (const span of markedSpans(state.doc, suggestionId, removed).reverse()) {
    transaction.delete(span.from, span.to)
  }

  return { ok: true, transaction, decision }
}

/**
 * Eine Entscheidung bleibt aus der Undo-Historie heraus: Rückgängig holte sonst die Marken
 * eines entschiedenen Vorschlags zurück, während seine Zeile entschieden bleibt — im Text
 * stünde ein Diff, den keine Karte mehr entscheiden kann.
 *
 * Den Marker des Markenwächters trägt sie wie jedes Kommando dieses Moduls: sie verantwortet
 * ihre Auszeichnungen selbst.
 */
function decisionTransaction(state: EditorState): Transaction {
  return state.tr.setMeta(suggestionCommandMeta, true).setMeta('addToHistory', false)
}

/**
 * Der Text, der den Vorschlag kennzeichnet, aus den Auszeichnungen gelesen, solange sie noch
 * dastehen.
 */
function snapshotOf(
  doc: ProseMirrorNode,
  suggestionId: string,
  kind: SuggestionKind,
): DecisionSnapshot {
  const textOf = (markName: string) =>
    markedSpans(doc, suggestionId, markName)
      .map((span) => span.text)
      .join('')

  if (kind === 'setBlockType') {
    const found = findBlockTypeChange(doc, suggestionId)
    if (!found) throw new Error('Der Blockart-Vorschlag hat kein Attribut im Dokument.')

    return { kind, from: found.change.from, to: found.change.to }
  }

  if (kind === 'insert') return { kind, insertedText: textOf('insertion') }
  if (kind === 'delete') return { kind, deletedText: textOf('deletion') }

  return { kind: 'replace', deletedText: textOf('deletion'), insertedText: textOf('insertion') }
}

/**
 * Die Textstücke, die eine Marke dieses Vorschlags tragen — und nur sie. Gemessen wird an den
 * Marken und nicht am Bereich zwischen ihnen: was der Nutzer dazwischen selbst geschrieben
 * hat, gehört ihm.
 */
type MarkedSpan = { from: number; to: number; text: string; mark: Mark }

function markedSpans(doc: ProseMirrorNode, suggestionId: string, markName: string): MarkedSpan[] {
  const spans: MarkedSpan[] = []

  doc.descendants((block, blockPosition) => {
    if (!block.isTextblock) return true

    block.forEach((child, offset) => {
      const mark = child.marks.find(
        (candidate) =>
          candidate.type.name === markName && candidate.attrs.suggestionId === suggestionId,
      )
      if (!mark || !child.isText) return

      const from = blockPosition + 1 + offset
      spans.push({ from, to: from + child.nodeSize, text: child.text ?? '', mark })
    })

    return false
  })

  return spans
}

/**
 * Der Block, an dem ein Blockart-Vorschlag hängt. Er trägt als einziger keine Marke, sondern
 * ein Attribut — wer nur nach Marken sucht, übersieht ihn.
 */
function findBlockTypeChange(
  doc: ProseMirrorNode,
  suggestionId: string,
): { position: number; change: BlockTypeChange } | null {
  let found: { position: number; change: BlockTypeChange } | null = null

  doc.descendants((block, position) => {
    if (!block.isTextblock) return true

    const change = block.attrs.blockTypeChange as BlockTypeChange | null
    if (change?.suggestionId === suggestionId) found = { position, change }

    return false
  })

  return found
}
