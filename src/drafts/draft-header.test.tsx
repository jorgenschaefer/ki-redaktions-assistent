import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { DraftSummary } from './draft'
import { DraftHeader } from './draft-header'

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

  it('nimmt am Titel noch keine Änderung an', () => {
    render(<DraftHeader draft={draft} />)

    expect(screen.getByLabelText('Titel')).toHaveAttribute('readonly')
  })
})
