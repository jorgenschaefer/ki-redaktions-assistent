import { describe, expect, it } from 'vitest'
import { editorSchema as schema } from '@/editor/extensions'
import { documentOf, paragraph, text } from '@/suggestions/test-documents'
import type { Thread } from './thread'
import { findMarkedPlaces, threadsInDocumentOrder } from './marked-place'

function anchored(value: string, threadId: string) {
  return schema.text(value, [schema.marks.threadAnchor.create({ threadId })])
}

function thread(id: string, createdAt: string): Thread {
  return { id, quotedText: id, createdAt: new Date(createdAt), messages: [], suggestions: [] }
}

function idsOf(threads: Thread[]): string[] {
  return threads.map((each) => each.id)
}

describe('Die markierte Stelle eines Threads', () => {
  /**
   * Getippter Text verliert seine Ankermarke, und der Anker bekommt dadurch Löcher. Die
   * Stelle reicht trotzdem von der ersten bis zur letzten Marke, samt allem dazwischen.
   */
  it('reicht von der ersten bis zur letzten Ankermarke, auch über ein Loch hinweg', () => {
    const doc = documentOf(paragraph(anchored('Süd', 't1'), text('-Tor-'), anchored('Beet', 't1')))

    expect(findMarkedPlaces(doc).get('t1')).toEqual({ from: 1, to: 13 })
  })
})

describe('Die Reihenfolge der Threads', () => {
  it('folgt der Position ihrer markierten Stelle im Text', () => {
    const doc = documentOf(
      paragraph(anchored('Süd', 't2'), text('-Tor-'), anchored('Beet', 't1')),
    )
    const threads = [thread('t1', '2026-08-19T10:00:00Z'), thread('t2', '2026-08-19T11:00:00Z')]

    expect(idsOf(threadsInDocumentOrder(threads, doc))).toEqual(['t2', 't1'])
  })

  /** Anker dürfen einander überlappen; gleiche Anfangsposition ist damit erreichbar. */
  it('entscheidet bei gleicher Anfangsposition nach der Anlegereihenfolge', () => {
    const twiceAnchored = schema.text('Süd', [
      schema.marks.threadAnchor.create({ threadId: 't1' }),
      schema.marks.threadAnchor.create({ threadId: 't2' }),
    ])
    const doc = documentOf(paragraph(twiceAnchored, text('-Tor-Beet')))
    const threads = [thread('t1', '2026-08-19T11:00:00Z'), thread('t2', '2026-08-19T10:00:00Z')]

    expect(idsOf(threadsInDocumentOrder(threads, doc))).toEqual(['t2', 't1'])
  })

  /**
   * Zwei Threads derselben Millisekunde sind erreichbar: die Anlegezeit entsteht im Browser.
   * Ohne letzten Stichentscheid hinge ihre Reihenfolge daran, wie sie hereingereicht wurden.
   */
  it('entscheidet bei gleicher Anlegezeit nach der Kennung', () => {
    const twiceAnchored = schema.text('Süd', [
      schema.marks.threadAnchor.create({ threadId: 't1' }),
      schema.marks.threadAnchor.create({ threadId: 't2' }),
    ])
    const doc = documentOf(paragraph(twiceAnchored, text('-Tor-Beet')))
    const sameMoment = '2026-08-19T10:00:00Z'

    expect(
      idsOf(threadsInDocumentOrder([thread('t2', sameMoment), thread('t1', sameMoment)], doc)),
    ).toEqual(['t1', 't2'])
  })

  /** Der Redakteur darf jeden Text löschen — ein Thread überlebt seine Marke und die Liste. */
  it('stellt einen Thread ohne Anker ans Ende', () => {
    const doc = documentOf(paragraph(text('Das '), anchored('Süd-Tor-Beet', 't2')))
    const threads = [thread('t1', '2026-08-19T10:00:00Z'), thread('t2', '2026-08-19T11:00:00Z')]

    expect(idsOf(threadsInDocumentOrder(threads, doc))).toEqual(['t2', 't1'])
  })
})
