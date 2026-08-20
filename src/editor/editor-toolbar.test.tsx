import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Editor } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { documentOf, inserted, paragraph, text } from '@/suggestions/test-documents'
import { EditorToolbar } from './editor-toolbar'
import { editorExtensions } from './extensions'

let editor: Editor | null = null
const onComment = vi.fn()

afterEach(() => {
  editor?.destroy()
  editor = null
  onComment.mockReset()
})

/** Ein Dokument, dessen Text vollständig ausgewählt ist — so wie vor jedem Griff zur Leiste. */
function renderToolbar(content: string | JSONContent = '<p>Baumpflege</p>'): Editor {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content,
  })
  editor.commands.selectAll()
  render(<EditorToolbar editor={editor} onComment={onComment} />)

  return editor
}

/**
 * Ein Absatz, in dem ein offener Vorschlag ein Wort einfügt — und die Auswahl liegt **ganz**
 * unter dieser Einfügung, so wie wenn der Redakteur das vorgeschlagene Wort markiert.
 */
function renderToolbarOnOpenInsertion() {
  const editor = renderToolbar(
    documentOf(paragraph(text('Baumpflege'), inserted(' zügig', 's1'))).toJSON(),
  )

  act(() => {
    editor.commands.setTextSelection({ from: 11, to: 17 })
  })
}

describe('Werkzeugleiste des Editors', () => {
  it('zeichnet die Auswahl fett und kursiv aus', async () => {
    const editor = renderToolbar()

    await userEvent.click(screen.getByRole('button', { name: 'Fett' }))
    await userEvent.click(screen.getByRole('button', { name: 'Kursiv' }))

    expect(editor.isActive('bold')).toBe(true)
    expect(editor.isActive('italic')).toBe(true)
  })

  /** Eine Blockart, die der Redakteur selbst wählt, gilt sofort — sie ist kein Vorschlag. */
  it('macht aus dem Absatz sofort eine Überschrift, ohne ihn auszuzeichnen', async () => {
    const editor = renderToolbar()

    await userEvent.click(screen.getByRole('button', { name: 'Überschrift 2' }))

    expect(editor.state.doc.firstChild?.type.name).toBe('heading')
    expect(editor.state.doc.firstChild?.attrs.level).toBe(2)
    expect(editor.state.doc.firstChild?.attrs.blockTypeChange).toBeNull()
  })

  it('kennt auch die dritte Stufe', async () => {
    const editor = renderToolbar()

    await userEvent.click(screen.getByRole('button', { name: 'Überschrift 3' }))

    expect(editor.state.doc.firstChild?.attrs.level).toBe(3)
  })

  it('macht aus dem Absatz eine Aufzählung', async () => {
    const editor = renderToolbar()

    await userEvent.click(screen.getByRole('button', { name: 'Aufzählung' }))

    expect(editor.isActive('bulletList')).toBe(true)
  })

  it('zeigt an, was an der Auswahl schon gilt', async () => {
    const editor = renderToolbar()
    expect(screen.getByRole('button', { name: 'Fett' })).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(screen.getByRole('button', { name: 'Fett' }))

    expect(screen.getByRole('button', { name: 'Fett' })).toHaveAttribute('aria-pressed', 'true')
    expect(editor.isActive('bold')).toBe(true)
  })

  it('lässt eine markierte Textstelle kommentieren', async () => {
    renderToolbar()

    await userEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))

    expect(onComment).toHaveBeenCalled()
  })

  /**
   * Die freigegebene Auswahl schweigt, wie die leere auch: ein Streifen neben einer
   * Schaltfläche, die offen steht, widerspräche ihr. Er stünde unter jeder gewöhnlichen
   * Auswahl, rückte die Lesespalte bei jedem Zug um eine Zeile und sagte sich über
   * `role="status"` jedes Mal an.
   */
  it('sagt bei einer kommentierbaren Auswahl nichts', () => {
    renderToolbar()

    expect(screen.getByRole('button', { name: 'Kommentieren' })).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  /** Ohne Auswahl gäbe es keine Stelle, an der ein Thread hinge — die Aktion steht still. */
  it('bietet das Kommentieren ohne Auswahl nicht an', () => {
    const editor = renderToolbar()

    act(() => {
      editor.commands.setTextSelection(3)
    })

    expect(screen.getByRole('button', { name: 'Kommentieren' })).toBeDisabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  /**
   * Text, der nur vorgeschlagen ist, war nie festgeschrieben: der Thread trüge einen leeren
   * Wortlaut. Hier sieht der Redakteur eine Auswahl vor sich, deshalb sagt die Leiste auch,
   * warum daran nichts geht — anders als bei der leeren Auswahl, die für sich spricht.
   */
  it('bietet das Kommentieren einer offenen Einfügung nicht an und sagt warum', () => {
    renderToolbarOnOpenInsertion()

    expect(screen.getByRole('button', { name: 'Kommentieren' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Diese Auswahl hält keinen festgeschriebenen Text, über den sich reden ließe.',
    )
  })

  /**
   * Ein leerer Draft ist der gewöhnliche Anfang. „Alles markieren“ deckt dort nichts als zwei
   * Blockgrenzen — eine Auswahl, in der kein festgeschriebenes Zeichen steht.
   */
  it('bietet das Kommentieren im leeren Draft nicht an', () => {
    renderToolbar('<p></p><p></p>')

    expect(screen.getByRole('button', { name: 'Kommentieren' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('keinen festgeschriebenen Text')
  })

  /**
   * Ohne das nähme der Griff zur Leiste dem Textfeld den Fokus — das löste einen
   * Speichervorgang aus und setzte die Schreibmarke zurück.
   */
  it('nimmt dem Textfeld nicht den Fokus', () => {
    renderToolbar()

    const button = screen.getByRole('button', { name: 'Fett' })
    const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    button.dispatchEvent(mouseDown)

    expect(mouseDown.defaultPrevented).toBe(true)
  })
})
