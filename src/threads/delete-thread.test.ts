import { describe, expect, it } from 'vitest'
import type { EditorState } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from '@/suggestions/committed-text'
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

function afterDeleting(state: EditorState, thread: Thread): EditorState {
  return deleteThread(state, thread).reduce((current, transaction) => current.apply(transaction), state)
}

describe('einen Thread löschen', () => {
  it('verwirft seine offenen Vorschläge und lässt den festgeschriebenen Text stehen', () => {
    const state = stateWithThread()

    const after = afterDeleting(state, threadWith(suggestion('s1', 'pending')))

    expect(committedText(after.doc)).toBe('Baumpflege nach')
    expect(after.doc.textContent).toBe('Baumpflege nach')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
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
