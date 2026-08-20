import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftSummary } from '@/drafts/draft'
import { getDraftsByLastChange } from '@/drafts/draft-storage'
import HomePage, { dynamic } from './page'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/drafts/draft-actions', () => ({
  createDraftAction: vi.fn(),
  deleteDraftAction: vi.fn(),
}))
vi.mock('@/drafts/draft-storage', () => ({ getDraftsByLastChange: vi.fn() }))

const getDraftsByLastChangeMock = vi.mocked(getDraftsByLastChange)

const draft: DraftSummary = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
}

beforeEach(() => vi.clearAllMocks())

describe('Startseite', () => {
  it('zeigt die Drafts in der Reihenfolge des Datenzugriffs', async () => {
    getDraftsByLastChangeMock.mockResolvedValue([draft, { ...draft, id: 'draft-2', title: 'Zweiter' }])

    render(await HomePage())

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Baumpflege im Süd-Tor-Beet'),
      expect.stringContaining('Zweiter'),
    ])
    expect(screen.queryByRole('heading', { name: 'Noch kein Draft' })).not.toBeInTheDocument()
  })

  it('erklärt ohne Drafts, was ein Draft ist, und bietet das Anlegen an', async () => {
    getDraftsByLastChangeMock.mockResolvedValue([])

    render(await HomePage())

    expect(screen.getByRole('heading', { name: 'Noch kein Draft' })).toBeInTheDocument()
    expect(screen.getByText(/Entwurf/)).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    // Zwei: die Aktion steht im Kopfbereich und noch einmal mitten im leeren Zustand — wer
    // vor einer leeren Liste sitzt, soll den Weg dort finden, wo er hinsieht.
    expect(screen.getAllByRole('button', { name: 'Neuer Draft' })).toHaveLength(2)
  })

  it('misst die Zeitangaben an der Uhr des Aufrufs', async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000)
    getDraftsByLastChangeMock.mockResolvedValue([{ ...draft, updatedAt: twoHoursAgo }])

    render(await HomePage())

    expect(screen.getByText('vor 2 Stunden')).toBeInTheDocument()
  })

  it('wird bei jedem Aufruf gerendert, statt beim Bauen vorgerendert', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('bietet das Anlegen auch dann an, wenn schon Drafts stehen', async () => {
    getDraftsByLastChangeMock.mockResolvedValue([draft])

    render(await HomePage())

    expect(screen.getAllByRole('button', { name: 'Neuer Draft' })).toHaveLength(1)
  })
})
