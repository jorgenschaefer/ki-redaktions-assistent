import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AskAiState } from '@/ai/ask-ai-state'
import type { SuggestionOnCard } from '@/suggestions/suggestion-on-card'
import type { ThreadOnCard } from './thread'
import { ThreadSidebar } from './thread-sidebar'

function thread(id: string, body: string, suggestions: SuggestionOnCard[] = []): ThreadOnCard {
  return {
    id,
    quotedText: `Wortlaut ${id}`,
    createdAt: new Date('2026-08-19T10:00:00Z'),
    anchored: true,
    suggestions,
    messages: [
      { id: `${id}-m1`, author: 'redakteur', body, createdAt: new Date('2026-08-19T10:00:00Z') },
    ],
  }
}

function open(id: string): SuggestionOnCard {
  return {
    id,
    reason: `Begründung ${id}`,
    change: { kind: 'delete', deletedText: 'müssen' },
    state: 'open',
  }
}

function renderSidebar(
  threads: ThreadOnCard[],
  askAiState: (threadId: string) => AskAiState = () => 'ready',
  decide: () => boolean = () => true,
) {
  const onReply = vi.fn()
  const onDelete = vi.fn()
  const onAskAi = vi.fn()
  const onDecide = vi.fn(decide)
  render(
    <ThreadSidebar
      threads={threads}
      askAiState={askAiState}
      onReply={onReply}
      onDelete={onDelete}
      onAskAi={onAskAi}
      onDecide={onDecide}
    />,
  )

  return { onReply, onDelete, onAskAi, onDecide }
}

/**
 * Die Seitenleiste mit einem Aufrufer, der wirklich entscheidet: nach dem Übernehmen steht der
 * Vorschlag als Protokoll da und nicht mehr zur Entscheidung. Ohne das wanderte der Fokus im
 * Test auf einen Vorschlag, den es so nicht mehr gibt.
 */
function renderDecidingSidebar(threads: ThreadOnCard[]) {
  function Deciding() {
    const [current, setCurrent] = useState(threads)

    return (
      <ThreadSidebar
        threads={current}
        askAiState={() => 'ready'}
        onReply={vi.fn()}
        onDelete={vi.fn()}
        onAskAi={vi.fn()}
        onDecide={(threadId, suggestionId) => {
          setCurrent((cards) =>
            cards.map((card) =>
              card.id === threadId
                ? {
                    ...card,
                    suggestions: card.suggestions.map((suggestion) =>
                      suggestion.id === suggestionId
                        ? { ...suggestion, state: 'accepted' as const }
                        : suggestion,
                    ),
                  }
                : card,
            ),
          )

          return true
        }}
      />
    )
  }

  render(<Deciding />)
}

/** Das erste „Übernehmen“ der Karte mit diesem Wortlaut. */
async function acceptFirstIn(quotedText: string) {
  await acceptIn(quotedText, 0)
}

async function acceptIn(quotedText: string, nth: number) {
  const card = screen.getByRole('article', { name: quotedText })
  await userEvent.click(within(card).getAllByRole('button', { name: 'Übernehmen' })[nth])
}

/** Die Vorschlagszeilen der Karte mit diesem Wortlaut, in ihrer Reihenfolge. */
function entriesIn(quotedText: string) {
  const card = screen.getByRole('article', { name: quotedText })

  return within(within(card).getByRole('list', { name: 'Vorschläge' })).getAllByRole('listitem')
}

describe('Seitenleiste der Threads', () => {
  it('erklärt bei leerem Draft, wie man beginnt', () => {
    renderSidebar([])

    expect(screen.getByRole('complementary', { name: 'Threads' })).toHaveTextContent(
      /markieren.*kommentieren/i,
    )
  })

  it('trägt eine Überschrift', () => {
    renderSidebar([thread('t1', 'Klingt zu technisch.')])

    expect(screen.getByRole('heading', { name: 'Threads' })).toBeInTheDocument()
  })

  /**
   * Die Spalte scrollt für sich. Ein absolut positionierter Nachfahre — die nur hörbaren
   * Texte an den Diff-Zeilen sind welche — bezieht sich sonst auf den Seitenkörper statt auf
   * sie, entkommt ihrem Zuschnitt und macht die ganze Seite scrollbar: der Kopfbereich
   * schöbe sich aus dem Bild. Das hält nur ein Positionsbezug auf der scrollenden Spalte.
   */
  it('bindet absolut positionierte Inhalte an die scrollende Spalte', () => {
    renderSidebar([thread('t1', 'Klingt zu technisch.')])

    const sidebar = screen.getByRole('complementary', { name: 'Threads' })
    expect(sidebar).toHaveClass('overflow-y-auto', 'relative')
  })

  /**
   * Die Überschrift bleibt beim Scrollen stehen und muss deshalb decken, was unter ihr
   * durchläuft. Der Farbton der Spalte ist durchscheinend; geerbt ergäbe er eine Überschrift,
   * durch die der Text der Karten hindurchsteht.
   */
  it('deckt mit der stehenden Überschrift, was unter ihr durchläuft', () => {
    renderSidebar([thread('t1', 'Klingt zu technisch.')])

    expect(screen.getByRole('heading', { name: 'Threads' })).toHaveClass('bg-paper')
  })

  it('zeigt je Thread den verankerten Wortlaut und den Verlauf', () => {
    renderSidebar([thread('t1', 'Klingt zu technisch.')])

    const card = screen.getByRole('article', { name: 'Wortlaut t1' })
    expect(within(card).getByText('Klingt zu technisch.')).toBeInTheDocument()
    expect(within(card).getByText('Redakteur')).toBeInTheDocument()
  })

  /** Jede Karte hat ihren eigenen Zustand: der Anker der einen sagt nichts über die andere. */
  it('reicht jeder Karte ihren eigenen KI-Zustand', () => {
    renderSidebar([thread('t1', 'Erster'), thread('t2', 'Zweiter')], (threadId) =>
      threadId === 't1' ? 'ready' : 'without-anchor',
    )

    const [first, second] = screen.getAllByRole('article')
    expect(within(first).getByRole('button', { name: 'KI fragen' })).toBeEnabled()
    expect(within(second).getByRole('button', { name: 'KI fragen' })).toBeDisabled()
  })

  /** Die Reihenfolge kommt von außen: sie folgt der Position im Text, nicht der Liste. */
  it('zeigt die Threads in der übergebenen Reihenfolge', () => {
    renderSidebar([thread('t2', 'Zweiter'), thread('t1', 'Erster')])

    expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Wortlaut t2',
      'Wortlaut t1',
    ])
  })

  it('reicht die Entscheidung mit Thread, Vorschlag und Richtung nach außen', async () => {
    const { onDecide } = renderSidebar([thread('t1', 'Erster', [open('s1')])])

    await userEvent.click(screen.getByRole('button', { name: 'Verwerfen' }))

    expect(onDecide).toHaveBeenCalledWith('t1', 's1', 'reject')
  })
})

describe('Der Fokus nach einer Entscheidung', () => {
  /**
   * Ein Kommando kann ablehnen. Wanderte der Fokus trotzdem, sähe der Redakteur die Karte
   * weiterrücken, während sein Text unverändert dasteht — die Oberfläche sagte das Gegenteil
   * dessen, was geschehen ist.
   */
  it('bleibt stehen, wenn die Entscheidung nicht durchging', async () => {
    renderSidebar([thread('t1', 'Erster', [open('s1'), open('s2')])], () => 'ready', () => false)
    const accept = screen.getAllByRole('button', { name: 'Übernehmen' })[0]

    await userEvent.click(accept)

    expect(document.activeElement).toBe(accept)
  })

  /**
   * Weiter und nicht zurück: der Vorschlag darüber steht offen, weil er nur noch verworfen
   * werden kann. Ein Sprung dorthin brächte den Fokus bei jeder Entscheidung an dieselbe
   * Stelle zurück, und die Karte wäre per Tastatur nicht zu Ende zu bringen.
   */
  it('geht vorwärts und nicht auf einen offenen Vorschlag darüber zurück', async () => {
    renderDecidingSidebar([
      thread('t1', 'Erster', [
        { ...open('s1'), state: 'text-changed' },
        open('s2'),
        open('s3'),
      ]),
    ])

    await acceptIn('Wortlaut t1', 1)

    expect(document.activeElement).toBe(entriesIn('Wortlaut t1')[2])
  })

  it('wandert auf den nächsten offenen Vorschlag derselben Karte', async () => {
    renderDecidingSidebar([thread('t1', 'Erster', [open('s1'), open('s2')])])

    await acceptFirstIn('Wortlaut t1')

    expect(document.activeElement).toBe(entriesIn('Wortlaut t1')[1])
  })

  it('wandert auf die nächste Karte, wenn die eigene keinen offenen mehr hat', async () => {
    renderDecidingSidebar([
      thread('t1', 'Erster', [open('s1')]),
      thread('t2', 'Zweiter', [open('s2')]),
    ])

    await acceptFirstIn('Wortlaut t1')

    expect(document.activeElement).toBe(screen.getByRole('article', { name: 'Wortlaut t2' }))
  })

  it('wandert auf die Überschrift, wenn keine Karte mehr folgt', async () => {
    renderDecidingSidebar([
      thread('t1', 'Erster', [open('s1')]),
      thread('t2', 'Zweiter', [open('s2')]),
    ])

    await acceptFirstIn('Wortlaut t2')

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Threads' }))
  })

  /** Zweimal hintereinander in derselben Karte: die zweite Entscheidung bewegt den Fokus auch. */
  it('wandert auch bei der nächsten Entscheidung derselben Karte weiter', async () => {
    renderDecidingSidebar([
      thread('t1', 'Erster', [open('s1'), open('s2')]),
      thread('t2', 'Zweiter'),
    ])

    await acceptFirstIn('Wortlaut t1')
    await acceptFirstIn('Wortlaut t1')

    expect(document.activeElement).toBe(screen.getByRole('article', { name: 'Wortlaut t2' }))
  })
})
