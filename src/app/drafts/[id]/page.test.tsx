import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { getDraftById } from '@/drafts/draft-storage'
import DraftPage, { dynamic } from './page'

const notFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND')
})

vi.mock('next/navigation', () => ({ notFound: () => notFound() }))
vi.mock('@/drafts/draft-actions', () => ({
  renameDraftAction: vi.fn(),
  saveDraftAction: vi.fn(),
}))
vi.mock('@/drafts/draft-storage', () => ({ getDraftById: vi.fn() }))

const getDraftByIdMock = vi.mocked(getDraftById)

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
  it('lädt den Draft serverseitig und zeigt seinen Kopfbereich', async () => {
    getDraftByIdMock.mockResolvedValue(draft)

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(getDraftByIdMock).toHaveBeenCalledWith('draft-1')
    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByText('LinkedIn-Post')).toBeInTheDocument()
  })

  it('zeigt den Editor mit dem geladenen Dokument', async () => {
    getDraftByIdMock.mockResolvedValue(draft)

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(screen.getByLabelText('Dokument')).toHaveTextContent('Das Süd-Tor-Beet')
    expect(screen.getByRole('toolbar', { name: 'Textgestaltung und Kommentare' })).toBeInTheDocument()
  })

  it('wird bei jedem Aufruf gerendert, statt beim Bauen vorgerendert', () => {
    expect(dynamic).toBe('force-dynamic')
  })

  it('meldet einen unbekannten Draft als nicht gefunden', async () => {
    getDraftByIdMock.mockResolvedValue(null)

    await expect(DraftPage({ params: Promise.resolve({ id: 'gibtesnicht' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
    expect(notFound).toHaveBeenCalled()
  })
})
