import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SuggestionEntry } from './suggestion-entry'
import type { SuggestionOnCard } from './suggestion-on-card'

const replaced: SuggestionOnCard = {
  id: 's1',
  reason: 'Weniger Jargon.',
  change: { kind: 'replace', deletedText: 'müssen', insertedText: 'sollen' },
  state: 'open',
}

function renderEntry(suggestion: SuggestionOnCard = replaced) {
  const onDecide = vi.fn()
  render(
    <ol>
      <SuggestionEntry suggestion={suggestion} onDecide={onDecide} />
    </ol>,
  )

  return { onDecide, entry: screen.getByRole('listitem') }
}

describe('Ein offener Vorschlag auf der Karte', () => {
  it('zeigt Löschung und Einfügung als eigene Elemente, nicht allein über Farbe', () => {
    const { entry } = renderEntry()

    expect(within(entry).getByLabelText('Vorgeschlagene Löschung')).toHaveTextContent('müssen')
    expect(within(entry).getByLabelText('Vorgeschlagene Einfügung')).toHaveTextContent('sollen')
  })

  /**
   * Durchstreichung, Unterstreichung und die Zeichen − und + sagen einem Vorleser nichts. Was
   * beide Zeilen unterscheidet, steht deshalb auch als Text da — zu hören, nicht zu sehen.
   */
  it('sagt jeder Zeile des Diffs vor, was sie ist', () => {
    const { entry } = renderEntry()

    expect(within(entry).getByText('Vorgeschlagene Löschung:')).toBeInTheDocument()
    expect(within(entry).getByText('Vorgeschlagene Einfügung:')).toBeInTheDocument()
  })

  it('nennt seine Art und seine Begründung', () => {
    const { entry } = renderEntry()

    expect(entry).toHaveAccessibleName(/Ersetzen/)
    expect(within(entry).getByText('Weniger Jargon.')).toBeInTheDocument()
  })

  it('bietet Übernehmen und Verwerfen einzeln an', async () => {
    const { onDecide, entry } = renderEntry()

    await userEvent.click(within(entry).getByRole('button', { name: 'Übernehmen' }))
    expect(onDecide).toHaveBeenCalledWith('s1', 'accept')

    await userEvent.click(within(entry).getByRole('button', { name: 'Verwerfen' }))
    expect(onDecide).toHaveBeenCalledWith('s1', 'reject')
  })

  it('nennt einen Blockart-Vorschlag als Übergang in Worten', () => {
    const { entry } = renderEntry({
      ...replaced,
      change: { kind: 'setBlockType', from: 'paragraph', to: 'heading2' },
    })

    expect(within(entry).getByText('Absatz → Überschrift 2')).toBeInTheDocument()
    expect(entry).toHaveAccessibleName(/Blockart/)
  })

  it('zeigt eine reine Einfügung ohne Löschung', () => {
    const { entry } = renderEntry({
      ...replaced,
      change: { kind: 'insert', insertedText: 'nach Plan ' },
    })

    expect(within(entry).getByLabelText('Vorgeschlagene Einfügung')).toHaveTextContent('nach Plan')
    expect(within(entry).queryByLabelText('Vorgeschlagene Löschung')).not.toBeInTheDocument()
  })
})

describe('Ein veralteter Vorschlag auf der Karte', () => {
  it('sperrt das Übernehmen sichtbar und lässt das Verwerfen stehen', async () => {
    const { onDecide, entry } = renderEntry({ ...replaced, state: 'text-changed' })

    expect(within(entry).getByRole('button', { name: 'Übernehmen' })).toBeDisabled()
    expect(within(entry).getByText(/Text geändert/)).toBeInTheDocument()

    await userEvent.click(within(entry).getByRole('button', { name: 'Verwerfen' }))
    expect(onDecide).toHaveBeenCalledWith('s1', 'reject')
  })

  /** Der Redakteur hat die Textstelle gelöscht: es steht nichts mehr da zum Übernehmen. */
  it('sagt es eigens, wenn im Text nichts mehr von ihm steht', () => {
    const { entry } = renderEntry({ ...replaced, change: null, state: 'markup-gone' })

    expect(within(entry).getByRole('button', { name: 'Übernehmen' })).toBeDisabled()
    expect(within(entry).getByRole('button', { name: 'Verwerfen' })).toBeEnabled()
    expect(within(entry).getByText(/Textstelle gelöscht/)).toBeInTheDocument()
  })
})

describe('Ein Blockart-Vorschlag in einer Aufzählung', () => {
  it('sperrt das Übernehmen sichtbar, nennt den Grund und lässt das Verwerfen stehen', () => {
    const { entry } = renderEntry({
      ...replaced,
      change: { kind: 'setBlockType', from: 'paragraph', to: 'heading2' },
      state: 'block-in-list-item',
    })

    expect(within(entry).getByRole('button', { name: 'Übernehmen' })).toBeDisabled()
    expect(within(entry).getByRole('button', { name: 'Verwerfen' })).toBeEnabled()
    expect(within(entry).getByText(/Aufzählung/)).toBeInTheDocument()
  })
})

describe('Ein entschiedener Vorschlag auf der Karte', () => {
  it('steht als Protokoll da und ist nicht noch einmal zu entscheiden', () => {
    const { entry } = renderEntry({
      ...replaced,
      change: { kind: 'delete', deletedText: 'müssen' },
      state: 'accepted',
    })

    expect(within(entry).getByText('Übernommen')).toBeInTheDocument()
    expect(within(entry).getByLabelText('Vorgeschlagene Löschung')).toHaveTextContent('müssen')
    expect(within(entry).queryByRole('button')).not.toBeInTheDocument()
  })

  it('nennt auch das Verwerfen als das, was es war', () => {
    const { entry } = renderEntry({ ...replaced, state: 'rejected' })

    expect(within(entry).getByText('Verworfen')).toBeInTheDocument()
    expect(within(entry).queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Ein Vorschlag vor dem fertigen Editor', () => {
  /** Über die Auszeichnungen ist nichts bekannt — also wird nichts behauptet und nichts angeboten. */
  it('zeigt seine Begründung, ohne etwas zu behaupten oder anzubieten', () => {
    const { entry } = renderEntry({ ...replaced, change: null, state: 'not-ready' })

    expect(within(entry).getByText('Weniger Jargon.')).toBeInTheDocument()
    expect(within(entry).queryByRole('button')).not.toBeInTheDocument()
    expect(within(entry).queryByRole('status')).not.toBeInTheDocument()
  })
})
