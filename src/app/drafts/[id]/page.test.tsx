import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { loadDraft } from '@/drafts/load-draft'
import DraftPage, { dynamic } from './page'

const notFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND')
})

vi.mock('next/navigation', () => ({ notFound: () => notFound() }))
vi.mock('@/drafts/draft-actions', () => ({
  renameDraftAction: vi.fn(),
  saveDraftAction: vi.fn(),
}))
vi.mock('@/drafts/load-draft', () => ({ loadDraft: vi.fn() }))

const loadDraftMock = vi.mocked(loadDraft)

const draft: Draft = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
  doc: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Das Süd-Tor-Beet' }] }],
  },
  threads: [],
}

beforeEach(() => vi.clearAllMocks())

describe('Editor-Seite eines Drafts', () => {
  it('lädt den abgeglichenen Draft serverseitig und zeigt seinen Kopfbereich', async () => {
    loadDraftMock.mockResolvedValue(draft)

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(loadDraftMock).toHaveBeenCalledWith('draft-1')
    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByText('LinkedIn-Post')).toBeInTheDocument()
  })

  it('zeigt den Editor mit dem geladenen Dokument', async () => {
    loadDraftMock.mockResolvedValue(draft)

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(screen.getByLabelText('Dokument')).toHaveTextContent('Das Süd-Tor-Beet')
    expect(screen.getByRole('toolbar', { name: 'Textgestaltung und Kommentare' })).toBeInTheDocument()
  })

  it('wird bei jedem Aufruf gerendert, statt beim Bauen vorgerendert', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('meldet einen unbekannten Draft als nicht gefunden', async () => {
    loadDraftMock.mockResolvedValue(null)

    await expect(DraftPage({ params: Promise.resolve({ id: 'gibtesnicht' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
    expect(notFound).toHaveBeenCalled()
  })
})
