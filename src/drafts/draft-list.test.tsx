import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSummary } from './draft'
import { deleteDraftAction } from './draft-actions'
import { DraftList } from './draft-list'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('./draft-actions', () => ({ deleteDraftAction: vi.fn() }))

const deleteDraftActionMock = vi.mocked(deleteDraftAction)

beforeEach(() => {
  vi.clearAllMocks()
  deleteDraftActionMock.mockResolvedValue({ ok: true })
})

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

  it('bietet je Eintrag das Löschen an und nennt dabei dessen Draft', () => {
    render(<DraftList drafts={drafts} now={now} />)

    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).getByRole('button', { name: '„Baumpflege im Süd-Tor-Beet“ löschen' }))
      .toBeInTheDocument()
    expect(within(items[1]).getByRole('button', { name: '„Redispatch 2.0“ löschen' })).toBeInTheDocument()
  })

  /**
   * Nicht nur vorhanden, sondern angeschlossen: eine Schaltfläche, die nach der Rückfrage
   * nichts löscht, sieht in jeder Prüfung auf ihr Vorhandensein genauso aus wie eine, die es tut.
   */
  it('löscht nach der Rückfrage den Draft der Karte, auf der es steht', async () => {
    render(<DraftList drafts={drafts} now={now} />)

    await userEvent.click(screen.getByRole('button', { name: '„Redispatch 2.0“ löschen' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Löschen' }),
    )

    expect(deleteDraftActionMock).toHaveBeenCalledWith({ id: 'draft-2' })
  })

  /**
   * Läge die Schaltfläche im Verweis, öffnete ein Klick die Rückfrage und navigierte
   * gleichzeitig in den Editor — die Rückfrage wäre unerreichbar, ehe sie gelesen ist.
   */
  it('stellt das Löschen neben den Verweis, nicht in ihn', () => {
    render(<DraftList drafts={drafts} now={now} />)

    const button = screen.getByRole('button', { name: '„Baumpflege im Süd-Tor-Beet“ löschen' })

    expect(button.closest('a')).toBeNull()
  })

  it('führt von jedem Eintrag in seinen Editor', () => {
    render(<DraftList drafts={drafts} now={now} />)

    expect(screen.getByRole('link', { name: /Baumpflege im Süd-Tor-Beet/ })).toHaveAttribute(
      'href',
      '/drafts/draft-1',
    )
  })
})
