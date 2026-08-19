import { describe, expect, it } from 'vitest'
import { editorSchema as schema } from '@/editor/extensions'
import { markupMarkNames } from './suggestion-markup'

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

    expect(schema.marks.insertion.spec.toDOM?.(insertion, false)).toEqual(['ins', 0])
    expect(schema.marks.deletion.spec.toDOM?.(deletion, false)).toEqual(['del', 0])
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

  it('lässt den Blockart-Vorschlag aus dem Markup heraus', () => {
    const blockTypeChange = { suggestionId: 's1', from: 'paragraph', to: 'heading3' }
    const paragraph = schema.nodes.paragraph.create({ blockTypeChange })

    expect(schema.nodes.paragraph.spec.toDOM?.(paragraph)).toEqual(['p', {}, 0])
  })

  it.each(markupMarkNames)('endet bei %s am Rand des Bereichs', (name) => {
    const marked = schema.text('Baum', [schema.marks[name].create({ suggestionId: 's1' })])
    const doc = schema.topNodeType.create(null, schema.nodes.paragraph.create(null, marked))

    expect(doc.resolve(5).marks()).toEqual([])
  })
})
