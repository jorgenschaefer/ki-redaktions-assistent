import { describe, expect, it } from 'vitest'
import { editorSchema as schema } from '@/editor/extensions'
import { markupMarkNames, suggestionMarkupLabels } from './suggestion-markup'

const blockTypeChange = { suggestionId: 's1', from: 'paragraph', to: 'heading3' }

describe('Auszeichnungen eines Vorschlags', () => {
  it('führen die Vorschlagskennung und bei der Löschung den festgehaltenen Wortlaut', () => {
    const insertion = schema.marks.insertion.create({ suggestionId: 's1' })
    const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baumpflege' })

    expect(insertion.attrs).toEqual({ suggestionId: 's1' })
    expect(deletion.attrs).toEqual({ suggestionId: 's1', quotedText: 'Baumpflege' })
  })

  it('führt am Anker allein die Thread-Kennung', () => {
    const anchor = schema.marks.threadAnchor.create({ threadId: 't1' })

    expect(anchor.attrs).toEqual({ threadId: 't1' })
  })

  it.each(markupMarkNames)('lässt zwei %s-Marken über demselben Text bestehen', (name) => {
    const first = schema.marks[name].create({ suggestionId: 's1', threadId: 't1' })
    const second = schema.marks[name].create({ suggestionId: 's2', threadId: 't2' })

    expect(second.addToSet([first])).toHaveLength(2)
  })

  it('stellt Einfügung und Löschung als eigene Elemente dar, nicht allein über Farbe', () => {
    const insertion = schema.marks.insertion.create({ suggestionId: 's1' })
    const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baum' })

    expect(schema.marks.insertion.spec.toDOM?.(insertion, false)).toEqual([
      'ins',
      { 'aria-label': suggestionMarkupLabels.insertion },
      0,
    ])
    expect(schema.marks.deletion.spec.toDOM?.(deletion, false)).toEqual([
      'del',
      { 'aria-label': suggestionMarkupLabels.deletion },
      0,
    ])
  })

  it('stellt den Anker ohne eigene Gestaltung dar', () => {
    const anchor = schema.marks.threadAnchor.create({ threadId: 't1' })

    expect(schema.marks.threadAnchor.spec.toDOM?.(anchor, false)).toEqual(['span', 0])
  })

  it('hängt den Blockart-Vorschlag als ein Attribut an den bestehenden Block', () => {
    const blockTypeChange = { suggestionId: 's1', from: 'paragraph', to: 'heading3' }

    expect(schema.nodes.paragraph.create({ blockTypeChange }).attrs).toEqual({ blockTypeChange })
    expect(schema.nodes.heading.create({ level: 2, blockTypeChange }).attrs).toEqual({
      level: 2,
      blockTypeChange,
    })
    expect(schema.nodes.paragraph.create().attrs.blockTypeChange).toBeNull()
  })

  /** Beide vorschlagbaren Blockarten tragen ihn; wer nur den Absatz nennt, übersieht die Hälfte. */
  it.each([
    ['p', () => schema.nodes.paragraph.create({ blockTypeChange })],
    ['h2', () => schema.nodes.heading.create({ level: 2, blockTypeChange })],
  ])('nennt die vorgeschlagene Blockart am %s in Worten, nicht allein über Farbe', (tag, block) => {
    expect(block().type.spec.toDOM?.(block())).toEqual([
      tag,
      expect.objectContaining({ 'data-block-type-change': 'Überschrift 3' }),
      0,
    ])
  })

  it('benennt den Absatz eigens, der sonst keinen Namen trägt', () => {
    const paragraph = schema.nodes.paragraph.create({ blockTypeChange })

    expect(schema.nodes.paragraph.spec.toDOM?.(paragraph)).toEqual([
      'p',
      {
        'data-block-type-change': 'Überschrift 3',
        'aria-label': 'Vorgeschlagene Blockart: Überschrift 3',
      },
      0,
    ])
  })

  /**
   * Eine Überschrift bezieht ihren Namen aus ihrem Inhalt. Ein Label ersetzte ihn, und in der
   * Überschriftenliste eines Vorlesers stünde statt der Überschrift der Vorschlag.
   */
  it('lässt der Überschrift ihren eigenen Namen', () => {
    const heading = schema.nodes.heading.create({ level: 2, blockTypeChange })

    expect(schema.nodes.heading.spec.toDOM?.(heading)).toEqual([
      'h2',
      { 'data-block-type-change': 'Überschrift 3' },
      0,
    ])
  })

  it('lässt die Vorschlagskennung aus dem Markup heraus', () => {
    const paragraph = schema.nodes.paragraph.create({ blockTypeChange })

    expect(JSON.stringify(schema.nodes.paragraph.spec.toDOM?.(paragraph))).not.toContain('s1')
  })

  it('lässt einen Block ohne Vorschlag unangetastet', () => {
    expect(schema.nodes.paragraph.spec.toDOM?.(schema.nodes.paragraph.create())).toEqual([
      'p',
      {},
      0,
    ])
  })

  it.each(markupMarkNames)('endet bei %s am Rand des Bereichs', (name) => {
    const marked = schema.text('Baum', [schema.marks[name].create({ suggestionId: 's1' })])
    const doc = schema.topNodeType.create(null, schema.nodes.paragraph.create(null, marked))

    expect(doc.resolve(5).marks()).toEqual([])
  })
})
