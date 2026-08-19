import { describe, expect, it } from 'vitest'
import { suggestionSnapshot } from './suggestion-snapshot'
import {
  blockTypeChanged,
  deleted,
  documentOf,
  inserted,
  paragraph,
  text,
} from './test-documents'

describe('Der Schnappschuss eines Vorschlags', () => {
  it('liest eine reine Einfügung aus dem Dokument', () => {
    const doc = documentOf(paragraph(text('Das '), inserted('neue ', 's1'), text('Baum')))

    expect(suggestionSnapshot(doc, 's1')).toEqual({ kind: 'insert', insertedText: 'neue ' })
  })

  it('liest eine reine Löschung aus dem Dokument', () => {
    const doc = documentOf(paragraph(text('Das '), deleted('alte ', 's1'), text('Baum')))

    expect(suggestionSnapshot(doc, 's1')).toEqual({ kind: 'delete', deletedText: 'alte ' })
  })

  it('liest eine Ersetzung als beides zusammen', () => {
    const doc = documentOf(paragraph(deleted('alte', 's1'), inserted('neue', 's1'), text(' Lage')))

    expect(suggestionSnapshot(doc, 's1')).toEqual({
      kind: 'replace',
      deletedText: 'alte',
      insertedText: 'neue',
    })
  })

  /** Was der Redakteur unmarkiert dazwischenschreibt, gehört ihm und nicht dem Vorschlag. */
  it('nimmt allein die ausgezeichneten Textstücke, nicht den Bereich dazwischen', () => {
    const doc = documentOf(
      paragraph(deleted('alte', 's1'), text(' eigene '), deleted('Lage', 's1')),
    )

    expect(suggestionSnapshot(doc, 's1')).toEqual({ kind: 'delete', deletedText: 'alteLage' })
  })

  it('liest einen Blockart-Vorschlag als Übergang zwischen zwei Blockarten', () => {
    const doc = documentOf(blockTypeChanged('s1', text('Was ich mir wünsche')))

    expect(suggestionSnapshot(doc, 's1')).toEqual({
      kind: 'setBlockType',
      from: 'paragraph',
      to: 'heading2',
    })
  })

  /** Ohne Auszeichnung gibt es nichts zu zeigen — die Karte hat dann nur noch ihr Protokoll. */
  it('bleibt ohne Auszeichnung im Dokument leer', () => {
    const doc = documentOf(paragraph(text('Ein Baum')))

    expect(suggestionSnapshot(doc, 's1')).toBeNull()
  })

  it('unterscheidet die Vorschläge, die über demselben Text liegen', () => {
    const doc = documentOf(paragraph(deleted('alte', 's1'), inserted('neue', 's2')))

    expect(suggestionSnapshot(doc, 's1')).toEqual({ kind: 'delete', deletedText: 'alte' })
    expect(suggestionSnapshot(doc, 's2')).toEqual({ kind: 'insert', insertedText: 'neue' })
  })
})
