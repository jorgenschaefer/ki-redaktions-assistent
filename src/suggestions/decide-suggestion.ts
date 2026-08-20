/**
 * Die Kommandos, mit denen ein Vorschlag entschieden wird. Sie wirken auf die
 * **Auszeichnungen** und nicht auf den Bereich: unmarkierter Nutzertext im Inneren eines
 * Vorschlags bleibt in jedem Fall unangetastet.
 *
 * Sie sind dokumentrein — sie bekommen einen `EditorState` und eine Vorschlagskennung und
 * kennen keine Datenbankzeile. Ob ein Vorschlag noch zu entscheiden ist, sagen allein seine
 * Auszeichnungen im Dokument.
 */
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { blockNodeFor, targetableBlockKindAt } from './block-kind'
import type { DecisionSnapshot, Suggestion } from './suggestion'
import { suggestionCommandMeta } from './suggestion-markup-guard'
import { findBlockTypeChange, markedSpans, suggestionSnapshot } from './suggestion-snapshot'
import { isSuggestionStale } from './suggestion-staleness'

/**
 * Der Schnappschuss kommt mit zurück, weil die Transaktion die Auszeichnungen entfernt: wer
 * ihn erst danach bauen wollte, hätte nichts mehr, woraus.
 *
 * `not-pending` heißt: im Dokument steht keine Auszeichnung dieser Kennung. Der Vorschlag ist
 * entschieden, es gab ihn nie, oder der Redakteur hat seine Textstelle gelöscht — im Dokument
 * bleibt in allen drei Fällen nichts zu tun.
 *
 * `stale` und `block-in-list-item` treffen allein das Übernehmen: der Vorschlag geht von einem
 * Wortlaut oder einer Blockart aus, die es nicht mehr gibt, beziehungsweise sein Block ist
 * inzwischen eingerückt und hat dort keine Zielart. Verworfen werden kann er in beiden Fällen
 * weiterhin.
 */
export type SuggestionDecisionOutcome =
  | { ok: true; transaction: Transaction; decision: DecisionSnapshot }
  | { ok: false; rejection: 'not-pending' | 'stale' | 'block-in-list-item' }

/**
 * Übernehmen heißt: der gelöschte Text geht, der eingefügte bleibt und verliert seine Marke.
 */
export function acceptSuggestion(
  state: EditorState,
  suggestionId: string,
): SuggestionDecisionOutcome {
  return decide(state, suggestionId, 'accept')
}

/**
 * Verwerfen ist dieselbe Bewegung andersherum: der nie festgeschriebene Einfügetext geht, der
 * bestehende bleibt. Deshalb kann Verwerfen kein geschriebenes Wort vernichten.
 */
export function rejectSuggestion(
  state: EditorState,
  suggestionId: string,
): SuggestionDecisionOutcome {
  return decide(state, suggestionId, 'reject')
}

/**
 * Beide Entscheidungen sind dieselbe Bewegung in entgegengesetzte Richtungen: eine Marke nimmt
 * ihren Text mit, die andere lässt ihn stehen und verschwindet allein.
 *
 * Allein das Übernehmen setzt darüber hinaus die vorgeschlagene Blockart, und allein es hat zu
 * prüfen, ob der Vorschlag überhaupt noch auf das Dokument passt: ein verworfener
 * Blockart-Vorschlag lässt dem Block die Art, die er **heute** hat, und ein veralteter
 * Vorschlag bleibt verwerfbar.
 */
export type SuggestionDecision = 'accept' | 'reject'

function decide(
  state: EditorState,
  suggestionId: string,
  decision: SuggestionDecision,
): SuggestionDecisionOutcome {
  const accepts = decision === 'accept'
  const removed = accepts ? 'deletion' : 'insertion'
  const kept = accepts ? 'insertion' : 'deletion'

  // Ohne Auszeichnung im Dokument steht nichts mehr zur Entscheidung: der Vorschlag ist
  // bereits entschieden, oder es gab ihn nie. Der Schnappschuss entsteht deshalb zuerst — er
  // ist zugleich die Antwort auf die Frage, ob überhaupt etwas dasteht.
  const snapshot = suggestionSnapshot(state.doc, suggestionId)
  if (!snapshot) return { ok: false, rejection: 'not-pending' }

  // Übernehmen heißt, den Text durch den vorgeschlagenen zu ersetzen. Passt der Vorschlag
  // nicht mehr auf das, was dasteht, vernichtete das die Änderung des Redakteurs — die Sperre
  // gehört deshalb hierher und nicht erst in die Oberfläche.
  if (accepts && isSuggestionStale(state.doc, suggestionId)) {
    return { ok: false, rejection: 'stale' }
  }

  const blockTypeChange = findBlockTypeChange(state.doc, suggestionId)
  const inside = blockTypeChange ? blockTypeChange.position + 1 : null

  if (accepts && inside !== null && !targetableBlockKindAt(state.doc, inside)) {
    return { ok: false, rejection: 'block-in-list-item' }
  }

  const transaction = decisionTransaction(state)

  if (blockTypeChange && inside !== null) {
    transaction.setNodeAttribute(blockTypeChange.position, 'blockTypeChange', null)

    if (accepts) {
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

  return { ok: true, transaction, decision: snapshot }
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
 * Ob eine Ablehnung des Kommandos trotzdem eine Entscheidung ist. `not-pending` beim
 * Verwerfen heißt: im Dokument steht nichts mehr von dem Vorschlag — dort ist nur nichts mehr
 * zu tun, verworfen gehört er trotzdem. Jede andere Ablehnung ist eine Sperre und lässt
 * Dokument wie Zeile, wie sie waren.
 */
export function countsAsDecision(
  decision: SuggestionDecision,
  outcome: SuggestionDecisionOutcome,
): boolean {
  return outcome.ok || (decision === 'reject' && outcome.rejection === 'not-pending')
}

/**
 * Die Zeile nach der Entscheidung. Der Schnappschuss kommt aus dem Kommando — und fehlt, wo
 * im Dokument keine Auszeichnung mehr stand, aus der sich einer bauen ließe: die Karte zeigt
 * dann einen Eintrag ohne Inhalt, und das ist ehrlicher als ein erfundener.
 */
export function decidedSuggestion(
  suggestion: Suggestion,
  decision: SuggestionDecision,
  outcome: SuggestionDecisionOutcome,
): Suggestion {
  return {
    ...suggestion,
    status: decidedStatuses[decision],
    decision: outcome.ok ? outcome.decision : null,
  }
}

const decidedStatuses = { accept: 'accepted', reject: 'rejected' } as const
