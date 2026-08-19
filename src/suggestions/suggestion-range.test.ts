import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { editorSchema as schema } from '@/editor/extensions'
import { findMarkupRanges } from './suggestion-range'

function deletion(text: string, suggestionId: string) {
  return schema.text(text, [schema.marks.deletion.create({ suggestionId, quotedText: text })])
}

function insertion(text: string, suggestionId: string) {
  return schema.text(text, [schema.marks.insertion.create({ suggestionId })])
}

function anchor(text: string, threadId: string) {
  return schema.text(text, [schema.marks.threadAnchor.create({ threadId })])
}

function documentOf(...paragraphs: ProseMirrorNode[][]) {
  return schema.topNodeType.create(
    null,
    paragraphs.map((content) => schema.nodes.paragraph.create(null, content)),
  )
}

describe('Bereich einer Kennung', () => {
  /** Unmarkierter Text im Inneren gehört dazu — er entsteht dort im Regelbetrieb (C-1). */
  it('reicht von der ersten bis zur letzten Marke und schließt Unmarkiertes ein', () => {
    const doc = documentOf([
      schema.text('Vor '),
      deletion('Baum', 's1'),
      schema.text('mitten'),
      insertion('neu', 's1'),
      schema.text(' nach'),
    ])

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map([['s1', { from: 5, to: 18 }]]))
  })

  it('hält die Bereiche zweier Vorschläge auseinander', () => {
    const doc = documentOf([deletion('Baum', 's1')], [insertion('Pflege', 's2')])

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(
      new Map([
        ['s1', { from: 1, to: 5 }],
        ['s2', { from: 7, to: 13 }],
      ]),
    )
  })

  /** Dieselbe Erste-bis-letzte-Regel trägt die markierte Stelle eines Threads. */
  it('rechnet den Anker über die Thread-Kennung', () => {
    const doc = documentOf([anchor('Baum', 't1'), schema.text('pflege'), anchor(' jetzt', 't1')])

    expect(findMarkupRanges(doc, 'threadId')).toEqual(new Map([['t1', { from: 1, to: 17 }]]))
    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map())
  })

  /**
   * Ein Blockart-Vorschlag trägt keine Marke: er hat keinen Textbereich, sondern einen Block.
   * Ihn hier als Bereich auszugeben, machte aus „von der ersten bis zur letzten Marke“ eine
   * zweite, stillschweigend andere Regel.
   */
  it('gibt einem Blockart-Vorschlag keinen Bereich', () => {
    const doc = schema.topNodeType.create(
      null,
      schema.nodes.paragraph.create(
        { blockTypeChange: { suggestionId: 's3', from: 'paragraph', to: 'heading2' } },
        schema.text('Baumpflege'),
      ),
    )

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map())
  })
})
