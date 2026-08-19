import { splitBlock } from '@tiptap/pm/commands'
import { TextSelection } from '@tiptap/pm/state'
import { EditorView } from '@tiptap/pm/view'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { editorSchema as schema } from '@/editor/extensions'
import { breakRejectedHint, suggestionBreakGuardKey } from './suggestion-break-guard'

/** „[Baumpflege] nach“ mit einer offenen Löschung von 1 bis 11. */
function viewWithOpenSuggestion(): EditorView {
  const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baumpflege' })
  const paragraph = schema.nodes.paragraph.create(null, [
    schema.text('Baumpflege', [deletion]),
    schema.text(' nach'),
  ])

  return new EditorView(document.createElement('div'), {
    state: createEditorState(schema.topNodeType.create(null, paragraph)),
  })
}

function breakAt(view: EditorView, position: number) {
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, position)))
  splitBlock(view.state, view.dispatch.bind(view))
}

describe('Grund des abgelehnten Umbruchs', () => {
  it('steht nach der Ablehnung am Zustand des Editors', async () => {
    const view = viewWithOpenSuggestion()

    breakAt(view, 5)
    await Promise.resolve()

    expect(suggestionBreakGuardKey.getState(view.state)).toBe(breakRejectedHint)
    expect(view.state.doc.childCount).toBe(1)

    view.destroy()
  })

  it('steht ohne Ablehnung nicht da', async () => {
    const view = viewWithOpenSuggestion()

    breakAt(view, 13)
    await Promise.resolve()

    expect(suggestionBreakGuardKey.getState(view.state)).toBeNull()

    view.destroy()
  })

  /** Wer weiterschreibt, hat den Hinweis gelesen — er soll nicht über der nächsten Eingabe stehen. */
  it('verschwindet, sobald das Dokument sich wieder ändert', async () => {
    const view = viewWithOpenSuggestion()
    breakAt(view, 5)
    await Promise.resolve()

    view.dispatch(view.state.tr.insertText('X', 5))

    expect(suggestionBreakGuardKey.getState(view.state)).toBeNull()

    view.destroy()
  })
})
