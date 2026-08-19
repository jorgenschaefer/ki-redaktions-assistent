import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSummary } from './draft'
import { renameDraftAction } from './draft-actions'
import { DraftTitleField } from './draft-title-field'

vi.mock('./draft-actions', () => ({ renameDraftAction: vi.fn() }))

const renameDraftActionMock = vi.mocked(renameDraftAction)

const draft: DraftSummary = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
}

beforeEach(() => {
  vi.clearAllMocks()
  renameDraftActionMock.mockResolvedValue({ ok: true })
})

describe('Titelfeld des Kopfbereichs', () => {
  it('nimmt eine Änderung am Titel an', async () => {
    render(<DraftTitleField draft={draft} />)

    await userEvent.type(screen.getByLabelText('Titel'), '!')

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet!')
  })

  it('speichert den Titel, wenn das Feld verlassen wird', async () => {
    render(
      <>
        <DraftTitleField draft={draft} />
        <button type="button">Woandershin</button>
      </>,
    )

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), 'Redispatch 2.0')
    await userEvent.click(screen.getByRole('button', { name: 'Woandershin' }))

    expect(renameDraftActionMock).toHaveBeenCalledWith({ id: 'draft-1', title: 'Redispatch 2.0' })
  })

  /** Ein Feld, das nur beim Wegklicken speichert, überrascht jeden, der die Eingabetaste drückt. */
  it('speichert auch, wenn der Titel mit der Eingabetaste abgeschlossen wird', async () => {
    render(<DraftTitleField draft={draft} />)

    await userEvent.type(screen.getByLabelText('Titel'), '{Enter}')

    expect(renameDraftActionMock).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), 'Redispatch 2.0{Enter}')

    expect(renameDraftActionMock).toHaveBeenCalledWith({ id: 'draft-1', title: 'Redispatch 2.0' })
  })

  it('stellt den vorherigen Titel wieder her und zeigt einen Hinweis, wenn er geleert wird', async () => {
    render(<DraftTitleField draft={draft} />)

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), '   {Enter}')

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bitte geben Sie einen Titel an. Der vorherige Titel ist wiederhergestellt.',
    )
    expect(renameDraftActionMock).not.toHaveBeenCalled()
  })

  /**
   * Der Streifen sagt sich einmal an. Wer danach ins Feld zurückkehrt, muss dort erfahren,
   * dass es beanstandet ist, und den Hinweis noch erreichen können.
   */
  it('hängt den Hinweis an das Feld, das er beanstandet', async () => {
    render(<DraftTitleField draft={draft} />)

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), '{Enter}')

    expect(screen.getByLabelText('Titel')).toHaveAccessibleDescription(
      'Bitte geben Sie einen Titel an. Der vorherige Titel ist wiederhergestellt.',
    )
  })

  /**
   * Der Hinweis berichtet, was mit der Eingabe geschehen ist — er behauptet nicht, dass im
   * Feld etwas Ungültiges steht. Nach der Wiederherstellung steht dort ein gültiger Titel.
   */
  it('erklärt den Titel im Feld nicht für ungültig', async () => {
    render(<DraftTitleField draft={draft} />)

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), '{Enter}')

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByLabelText('Titel')).not.toHaveAttribute('aria-invalid')
  })

  it('räumt den Hinweis weg, sobald das Feld wieder angefasst wird', async () => {
    render(<DraftTitleField draft={draft} />)
    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), '{Enter}')
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText('Titel'))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Titel')).not.toHaveAccessibleDescription()
  })

  it('zeigt ohne Beanstandung keinen Hinweis', () => {
    render(<DraftTitleField draft={draft} />)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Titel')).not.toHaveAccessibleDescription()
  })

  it('begrenzt die Eingabe auf die Länge, die der Endpunkt annimmt', () => {
    render(<DraftTitleField draft={draft} />)

    expect(screen.getByLabelText('Titel')).toHaveAttribute('maxlength', '200')
  })
})
