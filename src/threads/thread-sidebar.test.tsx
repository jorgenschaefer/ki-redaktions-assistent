import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

function renderSidebar(threads: Thread[]) {
  const onReply = vi.fn()
  const onDelete = vi.fn()
  render(<ThreadSidebar threads={threads} onReply={onReply} onDelete={onDelete} />)

  return { onReply, onDelete }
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

  /** Die Reihenfolge kommt von außen: sie folgt der Position im Text, nicht der Liste. */
  it('zeigt die Threads in der übergebenen Reihenfolge', () => {
    renderSidebar([thread('t2', 'Zweiter'), thread('t1', 'Erster')])

    expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Wortlaut t2',
      'Wortlaut t1',
    ])
  })
})
