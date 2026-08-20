/**
 * Das Kommando, das einen Thread aus dem Dokument nimmt: erst wird jeder offene Vorschlag der
 * Karte verworfen, dann fällt der Anker. Der festgeschriebene Text bleibt dabei, wie er stand —
 * Verwerfen kann kein geschriebenes Wort vernichten, und eine Ankermarke trägt keinen.
 *
 * Die Zeilen fallen mit dem Thread; ihre Auszeichnungen müssen deshalb vorher heraus, sonst
 * stünde im Text ein Diff, zu dem es keine Karte mehr gibt.
 *
 * Es gibt seine Transaktionen einzeln heraus und nicht den fertigen Zustand: der Editor muss
 * jede an seine Ansicht schicken. Wer ohne Browser prüft, wendet sie der Reihe nach an.
 */
import type { EditorState, Transaction } from '@tiptap/pm/state'
import { rejectSuggestion } from '@/suggestions/decide-suggestion'
import { removeThreadAnchor } from './anchor-thread'
import type { Thread } from './thread'

export function deleteThreadInDocument(state: EditorState, thread: Thread): Transaction[] {
  const transactions: Transaction[] = []
  let current = state

  for (const suggestion of thread.suggestions) {
    // Eine entschiedene Zeile hat im Dokument nichts mehr, was zu verwerfen wäre.
    const outcome = rejectSuggestion(current, suggestion.id)
    if (!outcome.ok) continue

    transactions.push(outcome.transaction)
    current = current.apply(outcome.transaction)
  }

  return [...transactions, removeThreadAnchor(current, thread.id)]
}
