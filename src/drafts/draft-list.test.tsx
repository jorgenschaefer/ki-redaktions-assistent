import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { DraftSummary } from './draft'
import { DraftList } from './draft-list'

const now = new Date('2026-08-19T12:00:00Z')

const drafts: DraftSummary[] = [
  {
    id: 'draft-1',
    title: 'Baumpflege im Süd-Tor-Beet',
    targetFormat: 'linkedin-post',
    updatedAt: new Date('2026-08-19T10:00:00Z'),
  },
  {
    id: 'draft-2',
    title: 'Redispatch 2.0',
    targetFormat: 'editorial-paragraph',
    updatedAt: new Date('2026-08-17T12:00:00Z'),
  },
]

describe('Draft-Liste', () => {
  it('zeigt je Draft Titel, Zielformat und relative Zeitangabe', () => {
    render(<DraftList drafts={drafts} now={now} />)

    const first = within(screen.getAllByRole('listitem')[0])
    expect(first.getByText('Baumpflege im Süd-Tor-Beet')).toBeInTheDocument()
    expect(first.getByText('LinkedIn-Post')).toBeInTheDocument()
    expect(first.getByText('vor 2 Stunden')).toBeInTheDocument()
  })

  it('führt die Drafts in der übergebenen Reihenfolge', () => {
    render(<DraftList drafts={drafts} now={now} />)

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Baumpflege im Süd-Tor-Beet'),
      expect.stringContaining('Redispatch 2.0'),
    ])
  })

  it('kürzt einen überlangen Titel, statt die Spalte zu sprengen', () => {
    render(<DraftList drafts={drafts} now={now} />)

    // Ein Flex-Kind hat `min-width: auto` und wüchse sonst über die Kartenbreite hinaus.
    expect(screen.getByText('Baumpflege im Süd-Tor-Beet')).toHaveClass('min-w-0', 'truncate')
  })

  it('führt von jedem Eintrag in seinen Editor', () => {
    render(<DraftList drafts={drafts} now={now} />)

    expect(screen.getByRole('link', { name: /Baumpflege im Süd-Tor-Beet/ })).toHaveAttribute(
      'href',
      '/drafts/draft-1',
    )
  })
})
