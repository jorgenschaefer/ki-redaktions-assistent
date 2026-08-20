import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CommentDialog } from './comment-dialog'

function renderDialog() {
  const onComment = vi.fn()
  const onOpenChange = vi.fn()
  render(<CommentDialog open onOpenChange={onOpenChange} onComment={onComment} />)

  return {
    onComment,
    onOpenChange,
    field: screen.getByRole('textbox', { name: 'Kommentar' }),
    submit: screen.getByRole('button', { name: 'Kommentieren' }),
  }
}

describe('Eine Textstelle kommentieren', () => {
  it('reicht den Kommentar hinaus und schließt sich', async () => {
    const { onComment, onOpenChange, field, submit } = renderDialog()

    await userEvent.type(field, 'Klingt zu technisch.')
    await userEvent.click(submit)

    expect(onComment).toHaveBeenCalledWith('Klingt zu technisch.')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  /**
   * Ein Thread ohne Nachricht hätte nichts zu zeigen: die Karte trüge nur ihren Wortlaut, und
   * niemand wüsste, was an der Stelle auffiel. Die Schaltfläche sagt das vorher, statt beim
   * Drücken zu scheitern.
   */
  it('lässt einen leeren Kommentar gar nicht erst abschicken', async () => {
    const { onComment, field, submit } = renderDialog()

    expect(submit).toBeDisabled()

    await userEvent.type(field, '   ')

    expect(submit).toBeDisabled()
    await userEvent.click(submit)
    expect(onComment).not.toHaveBeenCalled()
  })

  /** Der Wortlaut zählt, nicht der Leerraum darum: „ Baum " meint dasselbe wie „Baum". */
  it('schneidet den Leerraum um den Kommentar ab', async () => {
    const { onComment, field, submit } = renderDialog()

    await userEvent.type(field, '  Klingt zu technisch.  ')
    await userEvent.click(submit)

    expect(onComment).toHaveBeenCalledWith('Klingt zu technisch.')
  })

  /** Der nächste Kommentar fängt leer an — sonst stünde die vorige Notiz im Feld. */
  it('räumt das Feld nach dem Abschicken', async () => {
    const { field, submit } = renderDialog()

    await userEvent.type(field, 'Klingt zu technisch.')
    await userEvent.click(submit)

    expect(field).toHaveValue('')
  })

  it('schließt sich beim Abbrechen, ohne zu kommentieren', async () => {
    const { onComment, onOpenChange } = renderDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(onComment).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
