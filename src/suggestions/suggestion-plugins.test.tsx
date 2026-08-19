import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { editorExtensions } from '@/editor/extensions'
import { suggestionMarkupGuardKey } from './suggestion-markup-guard'

/** Ein Absatz, dessen Text als Löschung eines Vorschlags ausgezeichnet ist. */
const documentWithDeletion = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          marks: [{ type: 'deletion', attrs: { suggestionId: 's1', quotedText: 'Baumpflege' } }],
          text: 'Baumpflege',
        },
      ],
    },
  ],
}

describe('Plugins des Moduls im Editor', () => {
  it('gelten auch dort, wo jemand tippt — nicht nur im Zustand der Mechanik-Prüfungen', () => {
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: editorExtensions,
      content: documentWithDeletion,
    })

    editor.view.dispatch(editor.state.tr.insertText('X', 5))
    const typed = editor.state.doc.nodeAt(5)

    expect(suggestionMarkupGuardKey.get(editor.state)).toBeDefined()
    expect(typed?.text).toBe('X')
    expect(typed?.marks).toEqual([])

    editor.destroy()
  })
})
