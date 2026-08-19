import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorToolbar } from './editor-toolbar'
import { editorExtensions } from './extensions'

let editor: Editor | null = null
const onComment = vi.fn()

afterEach(() => {
  editor?.destroy()
  editor = null
  onComment.mockReset()
})

/** Ein Absatz, dessen Text vollständig ausgewählt ist — so wie vor jedem Griff zur Leiste. */
function renderToolbar(): Editor {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: '<p>Baumpflege</p>',
  })
  editor.commands.selectAll()
  render(<EditorToolbar editor={editor} onComment={onComment} />)

  return editor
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

  /** Ohne Auswahl gäbe es keine Stelle, an der ein Thread hinge — die Aktion steht still. */
  it('bietet das Kommentieren ohne Auswahl nicht an', () => {
    const editor = renderToolbar()

    act(() => {
      editor.commands.setTextSelection(3)
    })

    expect(screen.getByRole('button', { name: 'Kommentieren' })).toBeDisabled()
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
