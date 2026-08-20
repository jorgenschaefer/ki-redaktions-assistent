import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Draft } from '@/drafts/draft'
import { askAiInThreadAction } from '@/ai/ai-actions'
import { renameDraftAction, saveDraftAction } from '@/drafts/draft-actions'
import type { Thread } from '@/threads/thread'
import { DraftWorkspace } from './draft-workspace'

vi.mock('@/drafts/draft-actions', () => ({
  renameDraftAction: vi.fn(),
  saveDraftAction: vi.fn(),
}))
vi.mock('@/ai/ai-actions', () => ({ askAiInThreadAction: vi.fn() }))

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

/** Dieselbe Textstelle, im Dokument wirklich verankert. */
const anchoredDocument = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Das ' },
        {
          type: 'text',
          marks: [{ type: 'threadAnchor', attrs: { threadId: 't1' } }],
          text: 'Süd-Tor-Beet',
        },
      ],
    },
  ],
}

/** Derselbe Draft, dessen Textstelle schon kommentiert ist. */
const draftWithThread: Draft = {
  ...draft,
  threads: [
    {
      id: 't1',
      quotedText: 'Süd-Tor-Beet',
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
}

/** Die Threads jedes Schreibvorgangs — die Attrappe der Server Action kennt ihre Gestalt nicht. */
function writtenThreads(): Thread[][] {
  return vi
    .mocked(saveDraftAction)
    .mock.calls.map(([payload]) => (payload as { threads: Thread[] }).threads)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(renameDraftAction).mockResolvedValue({ ok: true })
  vi.mocked(saveDraftAction).mockResolvedValue({ ok: true })
})

describe('Arbeitsfläche eines Drafts', () => {
  it('zeigt Kopfbereich, Werkzeugleiste und den geladenen Text', () => {
    render(<DraftWorkspace draft={draft} aiConfigured />)

    expect(screen.getByLabelText('Titel')).toHaveValue('Baumpflege im Süd-Tor-Beet')
    expect(screen.getByRole('toolbar', { name: 'Textgestaltung und Kommentare' })).toBeInTheDocument()
    expect(screen.getByText('Das Süd-Tor-Beet')).toBeInTheDocument()
  })

  /** Das Textfeld ist die Hauptsache der Seite und braucht einen Namen, der das sagt. */
  it('gibt dem Textfeld einen Namen und lässt darin schreiben', () => {
    render(<DraftWorkspace draft={draft} aiConfigured />)

    const document = screen.getByLabelText('Dokument')
    expect(document).toHaveAttribute('contenteditable', 'true')
  })

  it('nennt den Speicherstand im Kopfbereich', () => {
    render(<DraftWorkspace draft={draft} aiConfigured />)

    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert')
  })

  it('erklärt in der Seitenleiste, wie man ohne Threads beginnt', () => {
    render(<DraftWorkspace draft={draft} aiConfigured />)

    expect(screen.getByRole('complementary', { name: 'Threads' })).toHaveTextContent(
      /markieren.*kommentieren/i,
    )
  })

  it('zeigt die geladenen Threads als Karten in der Seitenleiste', () => {
    render(<DraftWorkspace draft={draftWithThread} aiConfigured />)

    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })
    expect(within(card).getByText('Klingt zu technisch.')).toBeInTheDocument()
  })

  /** Der ganze Weg: markieren, kommentieren, und die Karte steht daneben. */
  it('legt aus einer markierten Textstelle einen Thread an', async () => {
    render(<DraftWorkspace draft={draft} aiConfigured />)
    await selectWholeDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))
    await userEvent.type(screen.getByLabelText('Kommentar'), 'Klingt zu technisch.')
    await userEvent.click(screen.getByRole('button', { name: 'Kommentieren' }))

    const card = screen.getByRole('article', { name: 'Das Süd-Tor-Beet' })
    expect(within(card).getByText('Klingt zu technisch.')).toBeInTheDocument()
  })
})

describe('Threads in der Seitenleiste', () => {
  it('hängt eine Antwort an den Verlauf der Karte an', async () => {
    render(<DraftWorkspace draft={draftWithThread} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.type(within(card).getByLabelText('Antwort'), 'Vielleicht „Frühlingsbeet“?')
    await userEvent.click(within(card).getByRole('button', { name: 'Antworten' }))

    expect(within(card).getByText('Vielleicht „Frühlingsbeet“?')).toBeInTheDocument()
    expect(within(card).getByText('Klingt zu technisch.')).toBeInTheDocument()
  })

  /** Löschen fragt nicht nach — es kann kein geschriebenes Wort vernichten. */
  it('nimmt die Karte ohne Rückfrage und lässt den Text stehen', async () => {
    render(<DraftWorkspace draft={draftWithThread} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.click(within(card).getByRole('button', { name: 'Löschen' }))

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByText('Das Süd-Tor-Beet')).toBeInTheDocument()
  })
})

/**
 * Markiert den ganzen Text, wie es der Redakteur vor dem Griff zur Leiste täte. Der Fokus
 * wird gesetzt statt geklickt: ein Mausklick ließe ProseMirror die Position aus Koordinaten
 * bestimmen, und die kennt jsdom nicht.
 */
async function selectWholeDocument() {
  screen.getByLabelText('Dokument').focus()
  await userEvent.keyboard('{Control>}a{/Control}')
}

/**
 * Der ganze Weg im Browser: drücken, die Antwort kommt, und sie steht als Nachricht der KI
 * in der Karte, während ihr Vorschlag als Diff im Text erscheint.
 */
describe('Die KI in einem Thread fragen', () => {
  const anchoredDraft: Draft = { ...draftWithThread, doc: anchoredDocument }

  it('macht aus der Antwort eine Nachricht der KI und einen Vorschlag im Text', async () => {
    vi.mocked(askAiInThreadAction).mockResolvedValue({
      ok: true,
      answer: {
        reply: 'Wie wäre „Frühlingsbeet“?',
        instructions: [
          {
            type: 'text',
            quote: 'Süd-Tor-Beet',
            replacement: 'Frühlingsbeet',
            reason: 'Weniger Jargon.',
          },
        ],
      },
    })
    render(<DraftWorkspace draft={anchoredDraft} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.click(within(card).getByRole('button', { name: 'KI fragen' }))

    expect(within(card).getByText(/Frühlingsbeet/)).toBeInTheDocument()
    expect(within(card).getByText('KI')).toBeInTheDocument()
    // Der gemeinsame Ausgang „etz“ ist abgeschnitten: der Diff zeigt, was sich wirklich ändert.
    const text = screen.getByLabelText('Dokument')
    expect(text.querySelector('del')).toHaveTextContent('Süd-Tor-B')
    expect(text.querySelector('ins')).toHaveTextContent('Frühlingsb')
  })

  /**
   * Der Satz in der Antwortzeile ist die Frage. Er muss beim Server liegen, bevor gefragt
   * wird — dort entsteht der Kontext aus dem gespeicherten Thread, und ohne ihn fragte der
   * Redakteur mit einem Verlauf, in dem seine eigene Zeile fehlt.
   */
  it('schickt den Text der Antwortzeile vor dem Aufruf hinaus', async () => {
    vi.mocked(askAiInThreadAction).mockResolvedValue({ ok: false })
    render(<DraftWorkspace draft={anchoredDraft} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.type(within(card).getByLabelText('Antwort'), 'Mach das kürzer.')
    await userEvent.click(within(card).getByRole('button', { name: 'KI fragen' }))

    expect(within(card).getByText('Mach das kürzer.')).toBeInTheDocument()

    const written = writtenThreads().findIndex((threads) =>
      threads[0].messages.some((message) => message.body === 'Mach das kürzer.'),
    )
    expect(written).toBeGreaterThanOrEqual(0)
    expect(vi.mocked(saveDraftAction).mock.invocationCallOrder[written]).toBeLessThan(
      vi.mocked(askAiInThreadAction).mock.invocationCallOrder[0],
    )
  })

  /** Ein Fehlschlag lässt Karte und Text, wie sie waren, und sagt es an der Karte. */
  it('lässt einen Fehlschlag Karte und Text unverändert', async () => {
    vi.mocked(askAiInThreadAction).mockResolvedValue({ ok: false })
    render(<DraftWorkspace draft={anchoredDraft} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.click(within(card).getByRole('button', { name: 'KI fragen' }))

    expect(within(card).getByText(/nicht geantwortet/)).toBeInTheDocument()
    expect(within(card).queryByText('KI')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Dokument').querySelector('ins')).toBeNull()
    expect(screen.getByLabelText('Dokument')).toHaveTextContent('Das Süd-Tor-Beet')
  })
})

/**
 * Ein Draft, in dem beides offen steht: eine Ersetzung mitten im Satz und ein Vorschlag auf
 * die Blockart des zweiten Absatzes.
 */
const draftWithSuggestions: Draft = {
  ...draft,
  doc: {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Das ' },
          {
            type: 'text',
            marks: [
              { type: 'threadAnchor', attrs: { threadId: 't1' } },
              { type: 'deletion', attrs: { suggestionId: 's1', quotedText: 'Süd-Tor-Beet' } },
            ],
            text: 'Süd-Tor-Beet',
          },
          {
            type: 'text',
            marks: [{ type: 'insertion', attrs: { suggestionId: 's1' } }],
            text: 'Stadtgärtnerbeet',
          },
        ],
      },
      {
        type: 'paragraph',
        attrs: { blockTypeChange: { suggestionId: 's2', from: 'paragraph', to: 'heading2' } },
        content: [{ type: 'text', text: 'Was ich mir wünsche' }],
      },
    ],
  },
  threads: [
    {
      ...draftWithThread.threads[0],
      suggestions: [
        {
          id: 's1',
          reason: '„Süd-Tor-Beet“ ist Jargon.',
          status: 'pending',
          createdAt: new Date('2026-08-19T10:05:00Z'),
          decision: null,
        },
        {
          id: 's2',
          reason: 'Das ist eine Überschrift.',
          status: 'pending',
          createdAt: new Date('2026-08-19T10:06:00Z'),
          decision: null,
        },
      ],
    },
  ],
}

describe('Vorschläge im Fließtext', () => {
  it('zeigt Löschung und Einfügung als eigene Elemente mit Namen, nicht allein über Farbe', () => {
    render(<DraftWorkspace draft={draftWithSuggestions} aiConfigured />)
    const document_ = screen.getByLabelText('Dokument')

    const deletion = within(document_).getByLabelText('Vorgeschlagene Löschung')
    const insertion = within(document_).getByLabelText('Vorgeschlagene Einfügung')

    expect(deletion.tagName).toBe('DEL')
    expect(deletion).toHaveTextContent('Süd-Tor-Beet')
    expect(insertion.tagName).toBe('INS')
    expect(insertion).toHaveTextContent('Stadtgärtnerbeet')
  })

  it('macht die vorgeschlagene Blockart am Block in Worten erkennbar', () => {
    render(<DraftWorkspace draft={draftWithSuggestions} aiConfigured />)
    const document_ = screen.getByLabelText('Dokument')

    const block = within(document_).getByLabelText('Vorgeschlagene Blockart: Überschrift 2')

    expect(block).toHaveAttribute('data-block-type-change', 'Überschrift 2')
    expect(block).toHaveTextContent('Was ich mir wünsche')
  })
})

describe('Einen Vorschlag entscheiden', () => {
  it('nennt auf der Karte den Übergang der Blockart in Worten', () => {
    render(<DraftWorkspace draft={draftWithSuggestions} aiConfigured />)

    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })
    expect(within(card).getByText('Absatz → Überschrift 2')).toBeInTheDocument()
  })

  /** Vom Kartenkopf aus ist die erste Entscheidung einen Tabulatorschritt entfernt. */
  it('ist per Tastatur erreichbar und schreibt den neuen Stand', async () => {
    render(<DraftWorkspace draft={draftWithSuggestions} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    card.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(
      within(card).getAllByRole('button', { name: 'Übernehmen' })[0],
    )

    await userEvent.keyboard('{Enter}')

    expect(screen.getByLabelText('Dokument')).not.toHaveTextContent('Süd-Tor-Beet')
    expect(saveDraftAction).toHaveBeenCalled()
  })

  /** Der Fokus bleibt in der Seitenleiste: erst der nächste Vorschlag, dann die Überschrift. */
  it('führt den Fokus von einer Entscheidung zur nächsten', async () => {
    render(<DraftWorkspace draft={draftWithSuggestions} aiConfigured />)
    const card = screen.getByRole('article', { name: 'Süd-Tor-Beet' })

    await userEvent.click(within(card).getAllByRole('button', { name: 'Übernehmen' })[0])

    const entries = within(within(card).getByRole('list', { name: 'Vorschläge' })).getAllByRole(
      'listitem',
    )
    expect(document.activeElement).toBe(entries[1])

    await userEvent.click(within(card).getByRole('button', { name: 'Übernehmen' }))

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Threads' }))
  })
})
