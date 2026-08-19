import { describe, expect, it } from 'vitest'
import { committedText, committedTextProjection } from './committed-text'
import { bulletList, deleted, documentOf, inserted, paragraph, text } from './test-documents'

describe('Klartextprojektion', () => {
  it('trennt zwei Textblöcke durch einen Zeilenumbruch', () => {
    const doc = documentOf(paragraph(text('Parkbetreiber')), paragraph(text('müssen liefern')))

    expect(committedText(doc)).toBe('Parkbetreiber\nmüssen liefern')
  })

  it('gibt n Textblöcken n−1 Zeilenumbrüche, auch quer durch eine Liste', () => {
    const doc = documentOf(
      paragraph(text('Baum')),
      bulletList(paragraph(text('Busch')), paragraph(text('Beet'))),
    )

    expect(committedText(doc)).toBe('Baum\nBusch\nBeet')
  })

  it('zählt einen leeren Block wie jeden anderen, auch als ersten', () => {
    const inDerMitte = documentOf(paragraph(text('Baum')), paragraph(), paragraph(text('Pflege')))
    const amAnfang = documentOf(paragraph(), paragraph(text('Baum')), paragraph(text('Pflege')))

    expect(committedText(inDerMitte)).toBe('Baum\n\nPflege')
    expect(committedTextProjection(inDerMitte).rangeOf(6, 6)).toEqual({ from: 9, to: 15 })
    expect(committedText(amAnfang)).toBe('\nBaum\nPflege')
  })

  it('projiziert einen einzelnen leeren Block auf den leeren Text', () => {
    expect(committedText(documentOf(paragraph()))).toBe('')
  })

  it('lässt eine offene Einfügung aus, behält aber eine offene Löschung', () => {
    const doc = documentOf(
      paragraph(deleted('müssen', 's1'), inserted('sollen', 's1'), text(' liefern')),
    )

    expect(committedText(doc)).toBe('müssen liefern')
  })
})

describe('Klartextprojektion eines Bereichs', () => {
  const doc = documentOf(paragraph(text('Parkbetreiber')), paragraph(text('müssen')))

  it('nimmt nur, was im Bereich liegt', () => {
    expect(committedText(doc, { from: 5, to: 9 })).toBe('betr')
  })

  it('trennt auch die angeschnittenen Blöcke durch einen Zeilenumbruch', () => {
    expect(committedText(doc, { from: 12, to: 18 })).toBe('er\nmü')
  })
})

describe('Weg vom Versatz zurück ins Dokument', () => {
  it('überspringt, was die Projektion überspringt', () => {
    const doc = documentOf(
      paragraph(deleted('müssen', 's1'), inserted('sollen', 's1'), text(' liefern')),
    )

    const { text: projected, rangeOf } = committedTextProjection(doc)

    expect(projected).toBe('müssen liefern')
    expect(rangeOf(0, 6)).toEqual({ from: 1, to: 7 })
    expect(rangeOf(6, 8)).toEqual({ from: 13, to: 21 })
  })

  it('lässt eine unmittelbar folgende Einfügung aus der Spanne heraus', () => {
    const doc = documentOf(paragraph(deleted('müssen', 's1'), inserted('sollen', 's1')))

    expect(committedTextProjection(doc).rangeOf(0, 6)).toEqual({ from: 1, to: 7 })
  })

  it('gibt einer leeren Spanne die Position vor dem Zeichen', () => {
    const doc = documentOf(paragraph(text('Baumpflege')))

    expect(committedTextProjection(doc).rangeOf(4, 0)).toEqual({ from: 5, to: 5 })
  })

  it('setzt den Trenner ans Ende des Blocks davor, auch wenn der nichts beisteuert', () => {
    const doc = documentOf(paragraph(text('abc'), inserted('XYZ', 's1')), paragraph(text('Pflege')))

    const { text: projected, rangeOf } = committedTextProjection(doc, { from: 4, to: 16 })

    expect(projected).toBe('\nPflege')
    expect(rangeOf(0, 1)).toEqual({ from: 7, to: 8 })
  })

  it('gibt dem leeren Block eine Position, statt auf den Dokumentanfang zu zeigen', () => {
    expect(committedTextProjection(documentOf(paragraph())).rangeOf(0, 0)).toEqual({
      from: 1,
      to: 1,
    })
  })

  it('meldet einen Versatz jenseits der Projektion, statt still ans Ende zu raten', () => {
    const { rangeOf } = committedTextProjection(documentOf(paragraph(text('Baum'))))

    expect(rangeOf(4, 0)).toEqual({ from: 5, to: 5 })
    expect(() => rangeOf(9, 1)).toThrow(/jenseits/)
  })

  it('reicht über die Blockgrenze, wo die Projektion ihren Zeilenumbruch hat', () => {
    const doc = documentOf(paragraph(text('Baum')), paragraph(text('Pflege')))

    expect(committedTextProjection(doc).rangeOf(0, 5)).toEqual({ from: 1, to: 6 })
  })
})
