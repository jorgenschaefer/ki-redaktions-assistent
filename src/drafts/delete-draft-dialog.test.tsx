import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSummary } from './draft'
import { deleteDraftAction } from './draft-actions'
import { DeleteDraftDialog } from './delete-draft-dialog'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('./draft-actions', () => ({ deleteDraftAction: vi.fn() }))

const deleteDraftActionMock = vi.mocked(deleteDraftAction)

const draft: DraftSummary = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
}

const trigger = { name: '„Baumpflege im Süd-Tor-Beet“ löschen' }

beforeEach(() => {
  vi.clearAllMocks()
  deleteDraftActionMock.mockResolvedValue({ ok: true })
})

describe('Bestätigung zum Löschen eines Drafts', () => {
  it('nennt im Aufruf den Draft, den es trifft', () => {
    render(<DeleteDraftDialog draft={draft} />)

    expect(screen.getByRole('button', trigger)).toBeInTheDocument()
  })

  it('löscht nichts, ehe der Draft beim Namen genannt und bestätigt ist', async () => {
    render(<DeleteDraftDialog draft={draft} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', trigger))

    expect(screen.getByRole('dialog')).toHaveTextContent('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByRole('dialog')).toHaveTextContent(/nicht rückgängig/)
    expect(deleteDraftActionMock).not.toHaveBeenCalled()
  })

  it('löscht den Draft, sobald bestätigt ist', async () => {
    render(<DeleteDraftDialog draft={draft} />)
    await userEvent.click(screen.getByRole('button', trigger))

    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))

    expect(deleteDraftActionMock).toHaveBeenCalledWith({ id: 'draft-1' })
  })

  /** Löschen ist unwiderruflich: die Eingabetaste auf der frisch geöffneten Rückfrage darf nicht löschen. */
  it('legt den Fokus auf Abbrechen, nicht auf Löschen', async () => {
    render(<DeleteDraftDialog draft={draft} />)

    await userEvent.click(screen.getByRole('button', trigger))

    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
  })

  /**
   * Bis die frische Liste steht, ist die Karte noch da. Ein zweiter Klick träfe einen Draft,
   * den es nicht mehr gibt, und der abgewiesene Versuch meldete ein Scheitern für ein Löschen,
   * das gelungen ist.
   */
  it('sperrt das Löschen, sobald es läuft', async () => {
    render(<DeleteDraftDialog draft={draft} />)
    await userEvent.click(screen.getByRole('button', trigger))

    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))

    expect(screen.getByRole('button', { name: 'Löschen' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(deleteDraftActionMock).toHaveBeenCalledTimes(1)
  })

  it('lässt den Draft stehen, wenn abgebrochen wird', async () => {
    render(<DeleteDraftDialog draft={draft} />)
    await userEvent.click(screen.getByRole('button', trigger))

    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteDraftActionMock).not.toHaveBeenCalled()
  })

  it('sagt es, wenn das Löschen scheitert, statt den Dialog still zu schließen', async () => {
    deleteDraftActionMock.mockResolvedValue({ ok: false })
    render(<DeleteDraftDialog draft={draft} />)
    await userEvent.click(screen.getByRole('button', trigger))

    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))

    expect(screen.getByRole('alert')).toHaveTextContent(/konnte nicht gelöscht werden/)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('begrüßt den wieder geöffneten Dialog nicht mit der Meldung des Vorversuchs', async () => {
    deleteDraftActionMock.mockResolvedValue({ ok: false })
    render(<DeleteDraftDialog draft={draft} />)
    await userEvent.click(screen.getByRole('button', trigger))
    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))

    await userEvent.click(screen.getByRole('button', trigger))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
