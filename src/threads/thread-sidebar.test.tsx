import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AskAiState } from '@/ai/ask-ai-state'
import type { Thread } from './thread'
import { ThreadSidebar } from './thread-sidebar'

function thread(id: string, body: string): Thread {
  return {
    id,
    quotedText: `Wortlaut ${id}`,
    createdAt: new Date('2026-08-19T10:00:00Z'),
    suggestions: [],
    messages: [
      { id: `${id}-m1`, author: 'redakteur', body, createdAt: new Date('2026-08-19T10:00:00Z') },
    ],
  }
}

function renderSidebar(threads: Thread[], askAiState: (threadId: string) => AskAiState = () => 'ready') {
  const onReply = vi.fn()
  const onDelete = vi.fn()
  const onAskAi = vi.fn()
  render(
    <ThreadSidebar
      threads={threads}
      askAiState={askAiState}
      onReply={onReply}
      onDelete={onDelete}
      onAskAi={onAskAi}
    />,
  )

  return { onReply, onDelete, onAskAi }
}

describe('Seitenleiste der Threads', () => {
  it('erklärt bei leerem Draft, wie man beginnt', () => {
    renderSidebar([])

    expect(screen.getByRole('complementary', { name: 'Threads' })).toHaveTextContent(
      /markieren.*kommentieren/i,
    )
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
})
