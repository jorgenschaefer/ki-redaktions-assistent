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

const threadedDraft = (): Draft => ({
  ...draft,
  doc: {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
            text: 'Das Süd-Tor-Beet',
          },
        ],
      },
    ],
  },
  threads: [
    {
      id: 't1',
      quotedText: 'Das Süd-Tor-Beet',
      createdAt: new Date('2026-08-19T10:00:00Z'),
      suggestions: [],
      messages: [
        {
          id: 'm1',
          author: 'redakteur',
          body: 'Klingt zu technisch.',
          createdAt: new Date('2026-08-19T10:00:00Z'),
        },
      ],
    },
  ],
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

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

  /**
   * Ob ein Schlüssel dasteht, weiß allein der Server. Ohne ihn bleibt alles bedienbar
   * und allein „KI fragen“ meldet sich als nicht eingerichtet.
   */
  it('sagt der Arbeitsfläche mit leerer Umgebung, dass kein Schlüssel eingerichtet ist', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    loadDraftMock.mockResolvedValue(threadedDraft())

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(screen.getByRole('button', { name: 'KI fragen' })).toBeDisabled()
    expect(screen.getByText(/ANTHROPIC_API_KEY/)).toBeInTheDocument()
    // Bedienbar bleibt der Rest: Text, Werkzeugleiste, Antwortfeld und Löschen.
    expect(screen.getByLabelText('Dokument')).toHaveTextContent('Das Süd-Tor-Beet')
    expect(screen.getByRole('button', { name: 'Antworten' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Löschen' })).toBeEnabled()
  })

  it('sagt der Arbeitsfläche mit Schlüssel, dass gefragt werden kann', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test')
    loadDraftMock.mockResolvedValue(threadedDraft())

    render(await DraftPage({ params: Promise.resolve({ id: 'draft-1' }) }))

    expect(screen.getByRole('button', { name: 'KI fragen' })).toBeEnabled()
  })

  it('meldet einen unbekannten Draft als nicht gefunden', async () => {
    loadDraftMock.mockResolvedValue(null)

    await expect(DraftPage({ params: Promise.resolve({ id: 'gibtesnicht' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    )
    expect(notFound).toHaveBeenCalled()
  })
})
