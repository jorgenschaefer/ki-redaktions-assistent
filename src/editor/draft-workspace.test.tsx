import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { renameDraftAction, saveDraftDocumentAction } from '@/drafts/draft-actions'
import { DraftWorkspace } from './draft-workspace'

vi.mock('@/drafts/draft-actions', () => ({
  renameDraftAction: vi.fn(),
  saveDraftDocumentAction: vi.fn(),
}))

const draft: Draft = {
  id: 'draft-1',
  title: 'Baumpflege im Süd-Tor-Beet',
  targetFormat: 'linkedin-post',
  updatedAt: new Date('2026-08-19T10:00:00Z'),
  doc: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Das Süd-Tor-Beet' }] }],
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(renameDraftAction).mockResolvedValue({ ok: true })
  vi.mocked(saveDraftDocumentAction).mockResolvedValue({ ok: true })
})

describe('Arbeitsfläche eines Drafts', () => {
  it('zeigt Kopfbereich, Werkzeugleiste und den geladenen Text', () => {
    render(<DraftWorkspace draft={draft} />)

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByRole('toolbar', { name: 'Textgestaltung' })).toBeInTheDocument()
    expect(screen.getByText('Das Süd-Tor-Beet')).toBeInTheDocument()
  })

  /** Das Textfeld ist die Hauptsache der Seite und braucht einen Namen, der das sagt. */
  it('gibt dem Textfeld einen Namen und lässt darin schreiben', () => {
    render(<DraftWorkspace draft={draft} />)

    const document = screen.getByLabelText('Dokument')
    expect(document).toHaveAttribute('contenteditable', 'true')
  })

  it('nennt den Speicherstand im Kopfbereich', () => {
    render(<DraftWorkspace draft={draft} />)

    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert')
  })
})
