/**
 * Was die Karte je Vorschlag zeigt: seine Begründung, was er ändert und woran er ist.
 *
 * Die Auskunft kommt aus zwei Quellen, je nachdem, ob noch etwas zu entscheiden ist. Ein
 * offener Vorschlag steht im Dokument und wird dort gelesen; ein entschiedener steht nur noch
 * als Protokoll in seiner Zeile, weil das Entscheiden seine Auszeichnungen entfernt hat.
 */
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { targetableBlockKindAt } from './block-kind'
import type { DecisionSnapshot, Suggestion } from './suggestion'
import { findBlockTypeChange, suggestionSnapshot } from './suggestion-snapshot'
import { suggestionStates } from './suggestion-staleness'

/**
 * `not-ready` heißt: der Editor steht noch nicht, über die Auszeichnungen ist nichts bekannt.
 * Die Karte hat dann nichts zu entscheiden anzubieten und nichts über den Text zu behaupten.
 *
 * `block-in-list-item` steht neben den beiden Arten des Veraltens, weil es dieselbe Folge und
 * einen anderen Grund hat: der Vorschlag passt noch, aber sein Block ist eingerückt und hat
 * dort keine Zielart. Ohne eigenen Zustand böte die Karte ein Übernehmen an, das das Kommando
 * ablehnt — ein Druck darauf täte lautlos nichts.
 */
export type SuggestionOnCardState =
  | 'not-ready'
  | 'open'
  | 'text-changed'
  | 'markup-gone'
  | 'block-in-list-item'
  | 'accepted'
  | 'rejected'

export type SuggestionOnCard = {
  id: string
  reason: string
  /** Was er ändert — offen aus dem Dokument gelesen, entschieden aus dem Protokoll. */
  change: DecisionSnapshot | null
  state: SuggestionOnCardState
}

export function suggestionsOnCard(
  doc: ProseMirrorNode | null,
  suggestions: readonly Suggestion[],
): SuggestionOnCard[] {
  // Der Zustand aller offenen Zeilen in einem Durchgang, nicht einer je Zeile.
  const states = doc
    ? suggestionStates(
        doc,
        suggestions.filter((suggestion) => suggestion.status === 'pending').map(({ id }) => id),
      )
    : null

  return suggestions.map(({ id, reason, status, decision }) => {
    if (status !== 'pending') return { id, reason, change: decision, state: status }
    if (!doc || !states) return { id, reason, change: null, state: 'not-ready' }

    // `suggestionStates` antwortet auf **jede** gefragte Kennung; fehlt eine, stimmt die
    // Annahme darüber nicht mehr. Ein stiller Rückfall auf „Textstelle gelöscht" sagte dem
    // Redakteur dann etwas über seinen Text, was nicht stimmt.
    const state = states.get(id)
    if (!state) throw new Error(`Kein Zustand für den offenen Vorschlag ${id}.`)

    return {
      id,
      reason,
      change: suggestionSnapshot(doc, id),
      state: state === 'open' && inListItem(doc, id) ? 'block-in-list-item' : state,
    }
  })
}

/**
 * Ob der Block eines Blockart-Vorschlags dort, wo er steht, überhaupt eine Zielart hätte.
 * Anlegen und Entscheiden fragen dieselbe Regel — der Redakteur kann den Block einrücken,
 * nachdem der Vorschlag entstanden ist.
 */
function inListItem(doc: ProseMirrorNode, suggestionId: string): boolean {
  const found = findBlockTypeChange(doc, suggestionId)

  return found !== null && !targetableBlockKindAt(doc, found.position + 1)
}

/**
 * Offen heißt: noch nicht entschieden. Auch ein gesperrter Vorschlag steht noch aus — er
 * wartet auf sein Verwerfen. Nur wo der Editor noch fehlt, steht nichts zur Entscheidung.
 */
export function isOpenOnCard(suggestion: SuggestionOnCard): boolean {
  return suggestion.state !== 'not-ready' && !decidedStates.has(suggestion.state)
}

const decidedStates = new Set<SuggestionOnCardState>(['accepted', 'rejected'])
