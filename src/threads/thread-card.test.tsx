import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AskAiState } from '@/ai/ask-ai-state'
import type { SuggestionOnCard } from '@/suggestions/suggestion-on-card'
import { ThreadCard } from './thread-card'
import type { ThreadOnCard } from './thread'

const thread: ThreadOnCard = {
  id: 't1',
  quotedText: 'Baumpflege',
  createdAt: new Date('2026-08-19T10:00:00Z'),
  anchored: true,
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

function renderCard(askAiState: AskAiState = 'ready', card: ThreadOnCard = thread) {
  const onReply = vi.fn()
  const onAskAi = vi.fn()
  const onDecide = vi.fn()
  render(
    <ThreadCard
      thread={card}
      askAiState={askAiState}
      onReply={onReply}
      onDelete={vi.fn()}
      onAskAi={onAskAi}
      onDecide={onDecide}
    />,
  )

  return { onReply, onAskAi, onDecide }
}

const open: SuggestionOnCard = {
  id: 's1',
  reason: 'Weniger Jargon.',
  change: { kind: 'delete', deletedText: 'müssen' },
  state: 'open',
}

describe('„KI fragen“ an der Karte', () => {
  /** Ein Thread ohne KI-Antwort bietet sie als sichtbar nächste Handlung an. */
  it('steht als Schaltfläche bereit', async () => {
    const { onReply, onAskAi } = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'KI fragen' }))

    expect(onAskAi).toHaveBeenCalledWith('t1')
    // Ein leeres Feld heißt schlicht: nur fragen.
    expect(onReply).not.toHaveBeenCalled()
  })

  /**
   * Was im Feld steht, ist die Frage an die KI. Es muss vor dem Aufruf im Verlauf stehen —
   * sonst fragte der Redakteur mit einem Satz, den das Modell nie zu sehen bekommt, und der
   * Satz stünde nach der Antwort noch immer ungesendet im Feld.
   */
  it('schickt zuerst den Text des Feldes als Antwort und fragt dann', async () => {
    const { onReply, onAskAi } = renderCard()

    await userEvent.type(screen.getByLabelText('Antwort'), 'Mach das kürzer.')
    await userEvent.click(screen.getByRole('button', { name: 'KI fragen' }))

    expect(onReply).toHaveBeenCalledWith('t1', 'Mach das kürzer.')
    expect(onAskAi).toHaveBeenCalledWith('t1')
    expect(onReply.mock.invocationCallOrder[0]).toBeLessThan(onAskAi.mock.invocationCallOrder[0])
    expect(screen.getByLabelText('Antwort')).toHaveValue('')
  })

  /** Leerraum ist kein geschriebenes Wort und wird nicht als Antwort abgelegt. */
  it('hält Leerraum allein für nichts Geschriebenes', async () => {
    const { onReply, onAskAi } = renderCard()

    await userEvent.type(screen.getByLabelText('Antwort'), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'KI fragen' }))

    expect(onReply).not.toHaveBeenCalled()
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
    expect(screen.getByText(/OPENAI_API_KEY/)).toBeInTheDocument()

    await userEvent.click(button)
    expect(onAskAi).not.toHaveBeenCalled()
  })

  /** Ein Thread ohne Anker kann nicht fragen; den Grund sagt die Karte oben, einmal. */
  it('ist ohne Anker gesperrt und sagt den Grund kein zweites Mal', () => {
    renderCard('without-anchor', { ...thread, anchored: false })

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

describe('Die Vorschläge an der Karte', () => {
  it('stehen unter dem Verlauf, je Vorschlag einer', () => {
    renderCard('ready', {
      ...thread,
      suggestions: [open, { ...open, id: 's2', reason: 'Kürzer.', state: 'rejected' }],
    })

    const entries = within(screen.getByRole('list', { name: 'Vorschläge' })).getAllByRole(
      'listitem',
    )
    expect(entries).toHaveLength(2)
    expect(entries[0]).toHaveTextContent('Weniger Jargon.')
    expect(entries[1]).toHaveTextContent('Kürzer.')
  })

  it('reicht die Entscheidung mit Thread und Vorschlag nach außen', async () => {
    const { onDecide } = renderCard('ready', { ...thread, suggestions: [open] })

    await userEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))

    expect(onDecide).toHaveBeenCalledWith('t1', 's1', 'accept')
  })

  it('bleibt ohne Vorschläge ohne Liste', () => {
    renderCard()

    expect(screen.queryByRole('list', { name: 'Vorschläge' })).not.toBeInTheDocument()
  })
})

describe('Eine Karte, deren Textstelle es nicht mehr gibt', () => {
  /** Der Wortlaut wird gerade dann gebraucht, wenn die Stelle fort ist. */
  it('zeigt den gespeicherten Wortlaut mit dem Hinweis, dass die Stelle fehlt', () => {
    renderCard('ready', { ...thread, anchored: false })

    const card = screen.getByRole('article', { name: 'Baumpflege' })
    expect(within(card).getByText('Baumpflege')).toBeInTheDocument()
    expect(within(card).getByText(/Textstelle gibt es nicht mehr/)).toBeInTheDocument()
  })

  it('sagt es an einer verankerten Karte nicht', () => {
    renderCard()

    expect(screen.queryByText(/Textstelle gibt es nicht mehr/)).not.toBeInTheDocument()
  })
})
