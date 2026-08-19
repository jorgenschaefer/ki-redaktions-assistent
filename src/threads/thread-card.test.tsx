import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AskAiState } from '@/ai/ask-ai-state'
import { ThreadCard } from './thread-card'
import type { Thread } from './thread'

const thread: Thread = {
  id: 't1',
  quotedText: 'Baumpflege',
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
}

function renderCard(askAiState: AskAiState = 'ready') {
  const onAskAi = vi.fn()
  render(
    <ThreadCard
      thread={thread}
      askAiState={askAiState}
      onReply={vi.fn()}
      onDelete={vi.fn()}
      onAskAi={onAskAi}
    />,
  )

  return { onAskAi }
}

describe('„KI fragen“ an der Karte', () => {
  /** Ein Thread ohne KI-Antwort bietet sie als sichtbar nächste Handlung an. */
  it('steht als Schaltfläche bereit', async () => {
    const { onAskAi } = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'KI fragen' }))

    expect(onAskAi).toHaveBeenCalledWith('t1')
  })

  /** Der Wartezustand tritt an ihre Stelle und lässt sich nicht drücken. */
  it('wird während des Aufrufs zum Wartezustand', () => {
    renderCard('asking')

    expect(screen.queryByRole('button', { name: 'KI fragen' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /fragt/i })).toBeDisabled()
  })

  /** Ohne Schlüssel sagt sie das und versucht keinen Aufruf. */
  it('ist ohne eingerichteten Schlüssel gesperrt und nennt den Grund', async () => {
    const { onAskAi } = renderCard('not-configured')
    const button = screen.getByRole('button', { name: 'KI fragen' })

    expect(button).toBeDisabled()
    expect(screen.getByText(/ANTHROPIC_API_KEY/)).toBeInTheDocument()

    await userEvent.click(button)
    expect(onAskAi).not.toHaveBeenCalled()
  })

  /** Ein Thread ohne Anker kann nicht fragen und nennt den Grund. */
  it('ist ohne Anker gesperrt und nennt den Grund', () => {
    renderCard('without-anchor')

    expect(screen.getByRole('button', { name: 'KI fragen' })).toBeDisabled()
    expect(screen.getByText(/Textstelle gibt es nicht mehr/)).toBeInTheDocument()
  })

  /** Der Fehlschlag steht an derselben Stelle, der Verlauf bleibt unverändert. */
  it('zeigt einen Fehlschlag, ohne den Verlauf anzutasten, und lässt es erneut versuchen', async () => {
    const { onAskAi } = renderCard('failed')

    expect(screen.getByText(/nicht geantwortet/)).toBeInTheDocument()
    expect(screen.getByText('Klingt zu technisch.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'KI fragen' }))
    expect(onAskAi).toHaveBeenCalledWith('t1')
  })

  /** Solange der Editor nicht steht, ist über den Anker nichts bekannt — und nichts zu sagen. */
  it('sperrt vor dem fertigen Editor, ohne etwas über den Text zu behaupten', () => {
    renderCard('not-ready')

    expect(screen.getByRole('button', { name: 'KI fragen' })).toBeDisabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('sagt im Regelfall nichts weiter dazu', () => {
    renderCard()

    expect(screen.getByRole('button', { name: 'KI fragen' })).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
