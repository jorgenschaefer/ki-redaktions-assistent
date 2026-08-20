import { describe, expect, it } from 'vitest'
import type { Suggestion } from '@/suggestions/suggestion'
import {
  answerFromAiInThread,
  decidedSuggestionInThread,
  replyToThread,
  writtenByRedakteur,
  type Thread,
} from './thread'

function threadWith(...suggestions: Suggestion[]): Thread {
  return {
    id: 't1',
    quotedText: 'Baumpflege',
    createdAt: new Date('2026-08-19T10:00:00Z'),
    messages: [
      {
        id: 'm1',
        author: 'redakteur',
        body: 'Klingt zu technisch.',
        createdAt: new Date('2026-08-19T10:00:00Z'),
      },
    ],
    suggestions,
  }
}

const pending: Suggestion = {
  id: 's1',
  reason: '„Baumpflege“ ist Jargon.',
  status: 'pending',
  createdAt: new Date('2026-08-19T10:05:00Z'),
  decision: null,
}

/** Ein zweiter Thread daneben: keine Änderung darf ihn streifen. */
const untouched: Thread = { ...threadWith(), id: 't2', messages: [] }

describe('Eine Nachricht des Redakteurs', () => {
  it('trägt ihn als Verfasser', () => {
    expect(writtenByRedakteur('Vielleicht „Frühlingsbeet“?')).toMatchObject({
      author: 'redakteur',
      body: 'Vielleicht „Frühlingsbeet“?',
    })
  })

  it('bekommt eine eigene Kennung, ehe eine Zeile von ihr weiß', () => {
    expect(writtenByRedakteur('Hm.').id).not.toBe(writtenByRedakteur('Hm.').id)
  })
})

describe('In einem Thread antworten', () => {
  it('hängt die Antwort hinten an und lässt den Verlauf davor stehen', () => {
    const [thread] = replyToThread([threadWith()], 't1', 'Vielleicht „Frühlingsbeet“?')

    expect(thread.messages.map((message) => message.body)).toEqual([
      'Klingt zu technisch.',
      'Vielleicht „Frühlingsbeet“?',
    ])
  })

  it('lässt die übrigen Threads unberührt', () => {
    const threads = replyToThread([threadWith(), untouched], 't1', 'Hm.')

    expect(threads[1]).toBe(untouched)
  })

  it('ändert nichts an einem Thread, den es nicht gibt', () => {
    const threads = [threadWith()]

    expect(replyToThread(threads, 't9', 'Hm.')).toEqual(threads)
  })
})

describe('Die Antwort der KI', () => {
  const answer = {
    message: {
      id: 'm2',
      author: 'ki' as const,
      body: 'Ein Vorschlag.',
      createdAt: new Date('2026-08-19T10:06:00Z'),
    },
    suggestions: [pending],
  }

  /**
   * Nachricht und Vorschläge gehören zusammen: eine Antwort, die ihre Vorschläge nicht
   * mitbrächte, wäre ein Versprechen, das das Dokument nicht hält.
   */
  it('zieht mit Nachricht und Vorschlägen zugleich ein', () => {
    const [thread] = answerFromAiInThread([threadWith()], 't1', answer)

    expect(thread.messages.at(-1)?.author).toBe('ki')
    expect(thread.suggestions).toEqual([pending])
  })

  it('hängt die Vorschläge hinten an die schon vorhandenen', () => {
    const earlier = { ...pending, id: 's0' }

    const [thread] = answerFromAiInThread([threadWith(earlier)], 't1', answer)

    expect(thread.suggestions.map(({ id }) => id)).toEqual(['s0', 's1'])
  })

  it('lässt die übrigen Threads unberührt', () => {
    const threads = answerFromAiInThread([threadWith(), untouched], 't1', answer)

    expect(threads[1]).toBe(untouched)
  })
})

describe('Eine entschiedene Vorschlagszeile', () => {
  const decided: Suggestion = { ...pending, status: 'rejected' }

  it('tritt an die Stelle der offenen', () => {
    const [thread] = decidedSuggestionInThread([threadWith(pending)], 't1', decided)

    expect(thread.suggestions).toEqual([decided])
  })

  it('lässt die übrigen Zeilen desselben Threads stehen', () => {
    const other = { ...pending, id: 's2' }

    const [thread] = decidedSuggestionInThread([threadWith(pending, other)], 't1', decided)

    expect(thread.suggestions).toEqual([decided, other])
  })

  it('lässt die übrigen Threads unberührt', () => {
    const threads = decidedSuggestionInThread([threadWith(pending), untouched], 't1', decided)

    expect(threads[1]).toBe(untouched)
  })
})
