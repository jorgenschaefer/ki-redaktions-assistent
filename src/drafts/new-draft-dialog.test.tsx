import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDraftAction } from './draft-actions'
import { NewDraftDialog } from './new-draft-dialog'

const push = vi.fn()

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('./draft-actions', () => ({ createDraftAction: vi.fn() }))

const createDraftActionMock = vi.mocked(createDraftAction)

beforeEach(() => {
  vi.clearAllMocks()
  createDraftActionMock.mockResolvedValue({ ok: true, draftId: 'draft-1' })
})

async function openDialog() {
  const user = userEvent.setup()
  render(<NewDraftDialog />)
  await user.click(screen.getByRole('button', { name: 'Neuer Draft' }))
  return user
}

describe('Dialog „Neuer Draft“', () => {
  it('bietet beide Zielformate an, LinkedIn-Post voreingestellt', async () => {
    await openDialog()

    expect(screen.getByRole('radio', { name: 'LinkedIn-Post' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Redaktioneller Absatz' })).not.toBeChecked()
  })

  it('legt mit Titel und Zielformat an und öffnet den Editor', async () => {
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), '  Baumpflege  ')
    await user.click(screen.getByRole('radio', { name: 'Redaktioneller Absatz' }))
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(createDraftActionMock).toHaveBeenCalledWith({
      title: 'Baumpflege',
      targetFormat: 'editorial-paragraph',
    })
    expect(push).toHaveBeenCalledWith('/drafts/draft-1')
  })

  it('lässt kein zweites Anlegen zu, während der Editor öffnet', async () => {
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), 'Baumpflege')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByRole('button', { name: 'Anlegen' })).toBeDisabled()
    expect(createDraftActionMock).toHaveBeenCalledTimes(1)
  })

  it('gibt das Anlegen nach einer Ablehnung wieder frei', async () => {
    createDraftActionMock.mockResolvedValue({ ok: false, fieldErrors: { title: 'Zu lang.' } })
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), 'Baumpflege')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByRole('button', { name: 'Anlegen' })).toBeEnabled()
  })

  it('gibt das Anlegen nach einem Fehlschlag des Endpunkts frei und erklärt ihn', async () => {
    createDraftActionMock.mockRejectedValue(new Error('Netzwerk weg'))
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), 'Baumpflege')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Der Draft konnte nicht angelegt werden.')
    expect(screen.getByRole('button', { name: 'Anlegen' })).toBeEnabled()
    expect(push).not.toHaveBeenCalled()
  })

  it('gibt das Anlegen wieder frei, wenn der Dialog währenddessen geschlossen wird', async () => {
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), 'Baumpflege')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Neuer Draft' }))

    expect(screen.getByRole('button', { name: 'Anlegen' })).toBeEnabled()
  })

  it('begrenzt die Titeleingabe schon im Feld', async () => {
    await openDialog()

    expect(screen.getByLabelText('Titel')).toHaveAttribute('maxlength', '200')
  })

  it('schließt sich über „Abbrechen“', async () => {
    const user = await openDialog()

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('vergisst die Meldung des letzten Versuchs beim erneuten Öffnen', async () => {
    const user = await openDialog()
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))
    expect(screen.getByLabelText('Titel')).toHaveAccessibleDescription(
      'Bitte geben Sie einen Titel an.',
    )

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await user.click(screen.getByRole('button', { name: 'Neuer Draft' }))

    expect(screen.getByLabelText('Titel')).not.toHaveAccessibleDescription()
  })

  it('blockiert einen leeren Titel mit einer Meldung am Feld', async () => {
    const user = await openDialog()

    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByLabelText('Titel')).toHaveAccessibleDescription(
      'Bitte geben Sie einen Titel an.',
    )
    expect(createDraftActionMock).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })

  it('blockiert einen Titel aus reinem Leerraum ebenso', async () => {
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), '   ')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByLabelText('Titel')).toHaveAccessibleDescription(
      'Bitte geben Sie einen Titel an.',
    )
    expect(createDraftActionMock).not.toHaveBeenCalled()
  })

  it('zeigt eine Ablehnung des Endpunkts am Feld', async () => {
    createDraftActionMock.mockResolvedValue({
      ok: false,
      fieldErrors: { title: 'Bitte geben Sie einen Titel an.' },
    })
    const user = await openDialog()

    await user.type(screen.getByLabelText('Titel'), 'Baumpflege')
    await user.click(screen.getByRole('button', { name: 'Anlegen' }))

    expect(screen.getByLabelText('Titel')).toHaveAccessibleDescription(
      'Bitte geben Sie einen Titel an.',
    )
    expect(push).not.toHaveBeenCalled()
  })
})
