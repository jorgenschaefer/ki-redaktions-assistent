import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DraftEditor } from './draft-editor'
import { editorExtensions } from './extensions'

let editor: Editor | null = null
const onComment = vi.fn()

afterEach(() => {
  editor?.destroy()
  editor = null
  onComment.mockReset()
})

function renderDraftEditor(hint: string | null = null) {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: '<p>Baumpflege im Süd-Tor-Beet</p>',
  })

  return render(<DraftEditor editor={editor} hint={hint} onComment={onComment} />)
}

describe('Textfläche des Editors', () => {
  it('zeigt Werkzeugleiste und Text', () => {
    renderDraftEditor()

    expect(screen.getByRole('toolbar', { name: 'Textgestaltung und Kommentare' })).toBeInTheDocument()
    expect(screen.getByText('Baumpflege im Süd-Tor-Beet')).toBeInTheDocument()
  })

  /** Die Leiste meldet den Wunsch zu kommentieren nach oben; wo er hinführt, weiß sie nicht. */
  it('reicht das Kommentieren aus der Leiste nach oben', async () => {
    renderDraftEditor()
    editor!.commands.selectAll()

    await userEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))

    expect(onComment).toHaveBeenCalled()
  })

  /** Ohne den Grund tut die Eingabetaste nichts, und die Eingabe versickerte kommentarlos. */
  it('sagt den Grund an, aus dem eine Eingabe abgelehnt wurde', () => {
    renderDraftEditor('Kein Absatzumbruch im Vorschlag.')

    expect(screen.getByRole('alert')).toHaveTextContent('Kein Absatzumbruch im Vorschlag.')
  })

  it('zeigt ohne Grund keine Ansage', () => {
    renderDraftEditor()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  /** Der Fließtext steht in der Lesespalte des Entwurfs, nicht über die ganze Breite. */
  it('hält den Text in der Lesespalte', () => {
    const { container } = renderDraftEditor()

    expect(container.querySelector('.max-w-reading')).not.toBeNull()
  })

  it('zeigt noch keine Leiste, solange der Editor nicht steht', () => {
    render(<DraftEditor editor={null} hint={null} onComment={onComment} />)

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })
})
