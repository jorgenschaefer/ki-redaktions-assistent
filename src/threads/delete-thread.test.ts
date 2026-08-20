import { describe, expect, it } from 'vitest'
import type { EditorState } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from '@/suggestions/committed-text'
import { findSuggestionInvariantViolations } from '@/suggestions/suggestion-invariants'
import { findSuggestionKind } from '@/suggestions/suggestion-kind'
import type { Suggestion } from '@/suggestions/suggestion'
import { deleted, documentOf, inserted, paragraph, text } from '@/suggestions/test-documents'
import { editorSchema } from '@/editor/extensions'
import { findMarkedPlaces } from './marked-place'
import type { Thread } from './thread'
import { deleteThread } from './delete-thread'

const angelegt = new Date('2026-08-19T10:00:00Z')

function anchored(value: string, threadId: string) {
  return editorSchema.text(value, [editorSchema.marks.threadAnchor.create({ threadId })])
}

function threadWith(...suggestions: Suggestion[]): Thread {
  return { id: 't1', quotedText: 'Baumpflege', createdAt: angelegt, messages: [], suggestions }
}

function suggestion(id: string, status: Suggestion['status']): Suggestion {
  return { id, reason: 'Genauer.', status, createdAt: angelegt, decision: null }
}

/** „Baumpflege nach“ mit dem Anker des Threads und einem offenen `replace` darin. */
function stateWithThread(): EditorState {
  return createEditorState(
    documentOf(
      paragraph(anchored('Baum', 't1'), deleted('pflege', 's1'), inserted('betrieb', 's1'), text(' nach')),
    ),
  )
}

/**
 * „Baumreihe und Pflege nach Osten“ mit dem Anker des Threads und zwei offenen Vorschlägen
 * darin. Die Einfügung steht **vor** der Löschung, denn ihr Verwerfen nimmt Text mit und
 * verschiebt alles dahinter: erst so fällt auf, wenn die zweite Entscheidung gegen den
 * Ausgangsstand statt gegen den fortgeführten gefällt wird und damit ins Leere greift.
 */
function stateWithInsertionAndDeletion(): EditorState {
  return createEditorState(
    documentOf(
      paragraph(
        anchored('Baum', 't1'),
        inserted('werk', 's1'),
        text(' und '),
        deleted('Pflege', 's2'),
        text(' nach Osten'),
      ),
    ),
  )
}

/**
 * Nach **jedem** Löschen muss die Invariantenprüfung schweigen: ein Dokument, in dem halbe
 * Auszeichnungen zurückbleiben, ist auch dann falsch, wenn der Text richtig aussieht.
 */
function afterDeleting(state: EditorState, thread: Thread): EditorState {
  const after = deleteThread(state, thread).reduce(
    (current, transaction) => current.apply(transaction),
    state,
  )
  expect(findSuggestionInvariantViolations(after.doc)).toEqual([])

  return after
}

describe('einen Thread löschen', () => {
  it('verwirft seine offenen Vorschläge und lässt den festgeschriebenen Text stehen', () => {
    const state = stateWithThread()

    const after = afterDeleting(state, threadWith(suggestion('s1', 'pending')))

    expect(committedText(after.doc)).toBe('Baumpflege nach')
    expect(after.doc.textContent).toBe('Baumpflege nach')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  /**
   * Jede zurückbleibende Auszeichnung stünde ohne Vorschlagszeile im Dokument; beim nächsten
   * Laden fiele sie fort und ihr Text bliebe stehen. Bei einer Einfügung wäre damit Text
   * dauerhaft festgeschrieben, der nie festgeschrieben wurde.
   */
  it('verwirft jeden seiner offenen Vorschläge und nicht nur den ersten', () => {
    const state = stateWithInsertionAndDeletion()
    const committedBefore = committedText(state.doc)

    const after = afterDeleting(
      state,
      threadWith(suggestion('s1', 'pending'), suggestion('s2', 'pending')),
    )

    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
    expect(findSuggestionKind(after.doc, 's2')).toBeNull()
    expect(committedText(after.doc)).toBe(committedBefore)
    expect(after.doc.textContent).toBe(committedBefore)
  })

  it('nimmt dem Dokument seinen Anker', () => {
    const state = stateWithThread()

    const after = afterDeleting(state, threadWith())

    expect(findMarkedPlaces(after.doc).has('t1')).toBe(false)
  })

  /** Eine entschiedene Zeile hat im Dokument nichts mehr, was zu verwerfen wäre. */
  it('lässt eine bereits entschiedene Vorschlagszeile auf sich beruhen', () => {
    const state = stateWithThread()

    const after = afterDeleting(state, threadWith(suggestion('s9', 'accepted')))

    expect(findSuggestionKind(after.doc, 's1')).toBe('replace')
    expect(findMarkedPlaces(after.doc).has('t1')).toBe(false)
  })
})
