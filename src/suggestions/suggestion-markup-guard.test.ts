import { undo } from '@tiptap/pm/history'
import { Fragment, Schema, Slice } from '@tiptap/pm/model'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import { EditorState, Plugin } from '@tiptap/pm/state'
import type { Transaction } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import type { EditorView } from '@tiptap/pm/view'
import {
  createSuggestionMarkupGuard,
  suggestionCommandMeta,
  suggestionMarkupGuardKey,
} from './suggestion-markup-guard'
import { editorSchema as schema } from '@/editor/extensions'

/** „Baumpflege“ als Löschung eines Vorschlags — der Bereich, in den hineingetippt wird. */
function documentWithDeletion(): ProseMirrorNode {
  const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baumpflege' })
  const paragraph = schema.nodes.paragraph.create(null, schema.text('Baumpflege', [deletion]))

  return schema.topNodeType.create(null, paragraph)
}

/** Derselbe Absatz ohne jede Auszeichnung. */
function plainDocument(): ProseMirrorNode {
  const paragraph = schema.nodes.paragraph.create(null, schema.text('Baumpflege'))

  return schema.topNodeType.create(null, paragraph)
}

/**
 * Ein Plugin, das vor dem Wächter auf die Eingabe des Nutzers eine eigene Transaktion
 * anhängt. Der Wächter darf sich davon nicht beirren lassen: was er als Nutzereingabe
 * behandelt, entscheidet die Herkunft der Transaktion und nicht ihre Nachbarschaft. Die drei
 * Fälle unten fahren ihn gegen genau diese Verschachtelung.
 */
function appendingPlugin(append: (transaction: Transaction) => Transaction): Plugin {
  return new Plugin({
    appendTransaction(transactions, _oldState, newState) {
      const onlyAppended = transactions.every((each) => each.getMeta('appendedTransaction'))

      return onlyAppended ? null : append(newState.tr)
    },
  })
}

/** Ein Vorschlag, wie ihn ein Kommando dieses Moduls anlegt. */
function proposed(text: string, suggestionId = 's2'): ProseMirrorNode {
  return schema.text(text, [schema.marks.insertion.create({ suggestionId })])
}

/** „Baumpflege“ als Einfügung eines Vorschlags. */
function documentWithInsertion(): ProseMirrorNode {
  return schema.topNodeType.create(null, schema.nodes.paragraph.create(null, proposed('Baumpflege', 's1')))
}

function stateWith(plugin: Plugin): EditorState {
  return EditorState.create({
    schema,
    doc: plainDocument(),
    plugins: [plugin, createSuggestionMarkupGuard()],
  })
}

function markNamesIn(doc: ProseMirrorNode, from: number, to: number): string[] {
  const names = new Set<string>()
  doc.nodesBetween(from, to, (node) => {
    for (const mark of node.marks) names.add(mark.type.name)
  })

  return [...names].sort()
}

/** Die Attribute der ersten Löschung im Dokument — sie müssen ein Rückgängig überleben. */
function firstDeletionAttrs(doc: ProseMirrorNode): unknown {
  let attrs: unknown = null
  doc.descendants((node) => {
    const deletion = node.marks.find((mark) => mark.type.name === 'deletion')
    if (deletion && !attrs) attrs = deletion.attrs
  })

  return attrs
}

function undone(state: EditorState): EditorState {
  let undoneState = state
  undo(state, (transaction) => {
    undoneState = state.apply(transaction)
  })

  return undoneState
}

describe('Auszeichnungen aus fremdem Inhalt entfernen', () => {
  it('nimmt im Bearbeiten-Modus getipptem Text die geerbte Auszeichnung', () => {
    const state = createEditorState(documentWithDeletion())

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(markNamesIn(doc, 5, 6)).toEqual([])
    expect(markNamesIn(doc, 1, 5)).toEqual(['deletion'])
    expect(markNamesIn(doc, 6, 12)).toEqual(['deletion'])
  })

  it('lässt die Undo-Historie Auszeichnungen samt Attributen wiederherstellen', () => {
    const state = createEditorState(documentWithDeletion())
    const withoutText = state.apply(state.tr.delete(1, 11))
    expect(withoutText.doc.textContent).toBe('')

    const { doc } = undone(withoutText)

    expect(doc.textContent).toBe('Baumpflege')
    expect(markNamesIn(doc, 1, 11)).toEqual(['deletion'])
    expect(firstDeletionAttrs(doc)).toEqual({ suggestionId: 's1', quotedText: 'Baumpflege' })
  })

  it('lässt die Kommandos dieses Moduls Auszeichnungen setzen', () => {
    const state = createEditorState(plainDocument())
    const insertion = schema.marks.insertion.create({ suggestionId: 's1' })
    const proposed = state.tr
      .insert(5, schema.text('neu', [insertion]))
      .setMeta(suggestionCommandMeta, true)

    const { doc } = state.apply(proposed)

    expect(doc.textContent).toBe('Baumneupflege')
    expect(markNamesIn(doc, 5, 8)).toEqual(['insertion'])
  })

  it('nimmt einem eingefügten Block den Blockart-Vorschlag', () => {
    const state = createEditorState(plainDocument())
    const foreign = schema.nodes.paragraph.create(
      { blockTypeChange: { suggestionId: 's9', from: 'paragraph', to: 'heading2' } },
      schema.text('Fremd'),
    )

    const { doc } = state.apply(state.tr.insert(12, foreign))

    expect(doc.childCount).toBe(2)
    expect(doc.lastChild?.attrs.blockTypeChange).toBeNull()
  })

  it('lässt einen Block, in den nur hineingeschrieben wurde, seinen Blockart-Vorschlag', () => {
    const blockTypeChange = { suggestionId: 's1', from: 'paragraph', to: 'heading2' }
    const paragraph = schema.nodes.paragraph.create({ blockTypeChange }, schema.text('Baumpflege'))
    const state = createEditorState(schema.topNodeType.create(null, paragraph))

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(doc.firstChild?.attrs.blockTypeChange).toEqual(blockTypeChange)
  })

  it('lässt einen Blockwechsel im Bearbeiten-Modus Löschung und Anker unversehrt', () => {
    const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baum' })
    const anchor = schema.marks.threadAnchor.create({ threadId: 't1' })
    const paragraph = schema.nodes.paragraph.create(null, [
      schema.text('Baum', [deletion]),
      schema.text('pflege', [anchor]),
    ])
    const state = createEditorState(schema.topNodeType.create(null, paragraph))

    const { doc } = state.apply(state.tr.setBlockType(1, 1, schema.nodes.heading, { level: 2 }))

    expect(doc.firstChild?.type.name).toBe('heading')
    expect(markNamesIn(doc, 1, 5)).toEqual(['deletion'])
    expect(markNamesIn(doc, 5, 11)).toEqual(['threadAnchor'])
  })

  it('nimmt eingefügtem Text auch den Anker eines Threads', () => {
    const state = createEditorState(plainDocument())
    const anchored = schema.text('verankert', [schema.marks.threadAnchor.create({ threadId: 't1' })])

    const { doc } = state.apply(state.tr.insert(5, anchored))

    expect(doc.textContent).toBe('Baumverankertpflege')
    expect(markNamesIn(doc, 5, 14)).toEqual([])
  })

  it('trifft bei mehreren Schritten einer Transaktion jede eingefügte Stelle', () => {
    const state = createEditorState(documentWithDeletion())

    const { doc } = state.apply(state.tr.insertText('X', 5).insertText('Y', 2))

    expect(doc.textContent).toBe('BYaumXpflege')
    expect(markNamesIn(doc, 2, 3)).toEqual([])
    expect(markNamesIn(doc, 6, 7)).toEqual([])
    expect(markNamesIn(doc, 1, 2)).toEqual(['deletion'])
    expect(markNamesIn(doc, 3, 6)).toEqual(['deletion'])
    expect(markNamesIn(doc, 7, 13)).toEqual(['deletion'])
  })

  it('rechnet die Bereiche durch die Transaktionen anderer Plugins hindurch', () => {
    const state = EditorState.create({
      schema,
      doc: documentWithDeletion(),
      plugins: [
        appendingPlugin((transaction) => transaction.insert(1, schema.text('AB'))),
        createSuggestionMarkupGuard(),
      ],
    })

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(doc.textContent).toBe('ABBaumXpflege')
    expect(markNamesIn(doc, 7, 8)).toEqual([])
    expect(markNamesIn(doc, 3, 7)).toEqual(['deletion'])
    expect(markNamesIn(doc, 8, 14)).toEqual(['deletion'])
  })

  it('lässt den Vorschlag stehen, den ein Kommando unmittelbar daneben anlegt', () => {
    const state = stateWith(
      appendingPlugin((transaction) =>
        transaction.insert(6, proposed('NEU')).setMeta(suggestionCommandMeta, true),
      ),
    )

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(doc.textContent).toBe('BaumXNEUpflege')
    expect(markNamesIn(doc, 5, 6)).toEqual([])
    expect(markNamesIn(doc, 6, 9)).toEqual(['insertion'])
  })

  it('lässt den Vorschlag stehen, der die getippte Stelle selbst ersetzt', () => {
    const state = stateWith(
      appendingPlugin((transaction) =>
        transaction.replaceWith(4, 7, proposed('NEU')).setMeta(suggestionCommandMeta, true),
      ),
    )

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(doc.textContent).toBe('BauNEUflege')
    expect(markNamesIn(doc, 4, 7)).toEqual(['insertion'])
  })

  it('kommt damit zurecht, dass ein Kommando die getippte Stelle ganz ersetzt', () => {
    const state = EditorState.create({
      schema,
      doc: documentWithInsertion(),
      plugins: [
        appendingPlugin((transaction) =>
          transaction
            .replaceWith(4, 7, proposed('NEU', 's1'))
            .setMeta(suggestionCommandMeta, true),
        ),
        createSuggestionMarkupGuard(),
      ],
    })

    const { doc } = state.apply(state.tr.insertText('X', 5))

    expect(doc.textContent).toBe('BauNEUflege')
    expect(markNamesIn(doc, 1, 12)).toEqual(['insertion'])
  })

  it('lässt eine Marke an bestehendem Text stehen — sie fügt nichts ein', () => {
    const state = createEditorState(plainDocument())
    const anchor = schema.marks.threadAnchor.create({ threadId: 't1' })

    const { doc } = state.apply(state.tr.addMark(1, 5, anchor))

    expect(markNamesIn(doc, 1, 5)).toEqual(['threadAnchor'])
  })
})

/** Der Weg, den eingefügter Inhalt nimmt; die View reicht ProseMirror mit, gebraucht wird sie nicht. */
function pasted(slice: Slice): Slice {
  const guard = suggestionMarkupGuardKey.get(createEditorState())
  if (!guard?.props.transformPasted) throw new Error('Der Wächter bereinigt keinen Paste.')

  return guard.props.transformPasted.call(guard, slice, null as unknown as EditorView, false)
}

describe('Auszeichnungen aus eingefügtem Inhalt entfernen', () => {
  it('entfernt Vorschlags- und Ankermarken und behält gewöhnliche Formatierung', () => {
    const insertion = schema.marks.insertion.create({ suggestionId: 's1' })
    const anchor = schema.marks.threadAnchor.create({ threadId: 't1' })
    const paragraph = schema.nodes.paragraph.create(null, [
      schema.text('neu', [insertion, schema.marks.bold.create()]),
      schema.text('verankert', [anchor]),
    ])

    const { content } = pasted(new Slice(Fragment.from(paragraph), 0, 0))

    expect(markNamesIn(schema.topNodeType.create(null, content), 0, 14)).toEqual(['bold'])
  })

  it('entfernt den Blockart-Vorschlag aus eingefügten Blöcken', () => {
    const blockTypeChange = { suggestionId: 's1', from: 'paragraph', to: 'heading2' }
    const paragraph = schema.nodes.paragraph.create({ blockTypeChange }, schema.text('Fremd'))

    const { content } = pasted(new Slice(Fragment.from(paragraph), 0, 0))

    expect(content.firstChild?.attrs.blockTypeChange).toBeNull()
  })
})

describe('Wächter an einem fremden Schema', () => {
  it('scheitert laut, wenn das Schema die Auszeichnungen nicht kennt', () => {
    const bare = new Schema({
      nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} },
    })
    const state = EditorState.create({ schema: bare, plugins: [createSuggestionMarkupGuard()] })

    expect(() => state.apply(state.tr.insertText('X', 1))).toThrow(/Auszeichnung/)
  })
})
