import { describe, expect, it } from 'vitest'
import { findMarkupRanges } from './suggestion-range'
import {
  anchored,
  blockTypeChanged,
  deleted,
  documentOf,
  inserted,
  paragraph,
  text,
} from './test-documents'

describe('Bereich einer Kennung', () => {
  /**
   * Unmarkierter Text im Inneren gehört dazu: er entsteht dort im Regelbetrieb, sobald jemand
   * im Bearbeiten-Modus in einen Vorschlag hineinschreibt — der Markenwächter nimmt dem
   * Getippten die Auszeichnung ab, und der Vorschlag bekommt so Löcher. Wer nur die
   * markierten Stücke zusammenzöge, führe an dem Text vorbei, den das Übernehmen anfasst.
   */
  it('reicht von der ersten bis zur letzten Marke und schließt Unmarkiertes ein', () => {
    const doc = documentOf(
      paragraph(
        text('Vor '),
        deleted('Baum', 's1'),
        text('mitten'),
        inserted('neu', 's1'),
        text(' nach'),
      ),
    )

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map([['s1', { from: 5, to: 18 }]]))
  })

  it('hält die Bereiche zweier Vorschläge auseinander', () => {
    const doc = documentOf(paragraph(deleted('Baum', 's1')), paragraph(inserted('Pflege', 's2')))

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(
      new Map([
        ['s1', { from: 1, to: 5 }],
        ['s2', { from: 7, to: 13 }],
      ]),
    )
  })

  /** Dieselbe Erste-bis-letzte-Regel trägt die markierte Stelle eines Threads. */
  it('rechnet den Anker über die Thread-Kennung', () => {
    const doc = documentOf(
      paragraph(anchored(text('Baum'), 't1'), text('pflege'), anchored(text(' jetzt'), 't1')),
    )

    expect(findMarkupRanges(doc, 'threadId')).toEqual(new Map([['t1', { from: 1, to: 17 }]]))
    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map())
  })

  /**
   * Ein Blockart-Vorschlag trägt keine Marke: er hat keinen Textbereich, sondern einen Block.
   * Ihn hier als Bereich auszugeben, machte aus „von der ersten bis zur letzten Marke“ eine
   * zweite, stillschweigend andere Regel.
   */
  it('gibt einem Blockart-Vorschlag keinen Bereich', () => {
    const doc = documentOf(blockTypeChanged('s3', text('Baumpflege')))

    expect(findMarkupRanges(doc, 'suggestionId')).toEqual(new Map())
  })
})
