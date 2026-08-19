import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSummary } from './draft'
import { renameDraftAction } from './draft-actions'
import { DraftHeader } from './draft-header'

vi.mock('./draft-actions', () => ({ renameDraftAction: vi.fn() }))

const renameDraftActionMock = vi.mocked(renameDraftAction)

beforeEach(() => {
  vi.clearAllMocks()
  renameDraftActionMock.mockResolvedValue({ ok: true })
})

const draft: DraftSummary = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
}

describe('Kopfbereich der Editor-Seite', () => {
  it('zeigt den Titel in einem Feld', () => {
    render(<DraftHeader draft={draft} />)

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
  })

  it('nennt das Zielformat, ohne eine Bedienfläche anzubieten, es zu ändern', () => {
    const { container } = render(<DraftHeader draft={draft} />)

    expect(screen.getByText('LinkedIn-Post')).toBeInTheDocument()

    // Anfassbar sind genau zwei Dinge: der Rückweg und das Titelfeld. Geprüft wird die
    // Abwesenheit jeder weiteren Bedienfläche, nicht eine Liste bekannter Gestalten —
    // ein Umschalter aus `<span role="radio" tabIndex={0}>` wäre sonst durchgerutscht.
    const reachable = [...container.querySelectorAll<HTMLElement>('*')].filter(
      (element) => element.tabIndex >= 0 || element.isContentEditable,
    )
    expect(reachable.map((element) => element.textContent || element.getAttribute('aria-label'))).toEqual([
      'Alle Drafts',
      'Titel',
    ])
    expect(container.querySelector('[role]')).toBeNull()
  })

  it('führt zurück zur Liste', () => {
    render(<DraftHeader draft={draft} />)

    expect(screen.getByRole('link', { name: 'Alle Drafts' })).toHaveAttribute('href', '/')
  })

  /**
   * Nicht nur schreibbar, sondern angeschlossen: ein Feld, das Eingaben annimmt und nirgends
   * hinschreibt, verwürfe sie stillschweigend — der Grund, aus dem es vorher gesperrt war.
   */
  it('lässt den Titel im Feld umbenennen und speichert ihn', async () => {
    render(<DraftHeader draft={draft} />)
    expect(screen.getByLabelText('Titel')).not.toHaveAttribute('readonly')

    await userEvent.clear(screen.getByLabelText('Titel'))
    await userEvent.type(screen.getByLabelText('Titel'), 'Redispatch 2.0{Enter}')

    expect(renameDraftActionMock).toHaveBeenCalledWith({
      id: 'draft-1',
      title: 'Redispatch 2.0',
    })
  })
})
