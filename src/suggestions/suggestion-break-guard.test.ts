import { joinBackward, splitBlock } from '@tiptap/pm/commands'
import { Fragment, Slice } from '@tiptap/pm/model'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { editorSchema as schema } from '@/editor/extensions'
import { findSuggestionInvariantViolations } from './suggestion-invariants'
import { suggestionCommandMeta } from './suggestion-markup-guard'
import { blockTypeChanged, documentOf, paragraph, text } from './test-documents'

/**
 * „Vor [Baumpflege][Pflege] nach“: die Löschung von 5 bis 15, die Einfügung von 15 bis 21 —
 * ein offener Vorschlag, dessen Bereich von 5 bis 21 reicht.
 */
function stateWithOpenSuggestion(): EditorState {
  const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baumpflege' })
  const insertion = schema.marks.insertion.create({ suggestionId: 's1' })
  const paragraph = schema.nodes.paragraph.create(null, [
    schema.text('Vor '),
    schema.text('Baumpflege', [deletion]),
    schema.text('Pflege', [insertion]),
    schema.text(' nach'),
  ])

  return createEditorState(schema.topNodeType.create(null, paragraph))
}

/** Der Absatzumbruch, so wie ihn die Eingabetaste auslöst. */
function brokenAt(state: EditorState, position: number): EditorState {
  const withCursor = state.apply(state.tr.setSelection(TextSelection.create(state.doc, position)))
  let broken = withCursor
  splitBlock(withCursor, (transaction) => {
    broken = withCursor.apply(transaction)
  })

  return broken
}

function blockTexts(doc: ProseMirrorNode): string[] {
  const texts: string[] = []
  doc.forEach((block) => texts.push(block.textContent))

  return texts
}

describe('Absatzumbruch im Bereich eines offenen Vorschlags', () => {
  it('lässt das Dokument unverändert und die Invarianten still', () => {
    const state = stateWithOpenSuggestion()

    const broken = brokenAt(state, 10)

    expect(broken.doc.toJSON()).toEqual(state.doc.toJSON())
    expect(findSuggestionInvariantViolations(broken.doc)).toEqual([])
  })

  /** Der unmarkierte Text im Inneren gehört zum Bereich — auch dort teilt der Umbruch. */
  it('lehnt ihn auch zwischen den Marken desselben Vorschlags ab', () => {
    const state = stateWithOpenSuggestion()

    expect(brokenAt(state, 15).doc.toJSON()).toEqual(state.doc.toJSON())
  })

  it('lässt Tippen im Bereich unangetastet', () => {
    const state = stateWithOpenSuggestion()

    const typed = state.apply(state.tr.insertText('X', 10))

    expect(typed.doc.textContent).toBe('Vor BaumpXflegePflege nach')
    expect(findSuggestionInvariantViolations(typed.doc)).toEqual([])
  })
})

describe('Absatzumbruch außerhalb offener Vorschläge', () => {
  it('teilt den Absatz wie gewohnt', () => {
    const broken = brokenAt(stateWithOpenSuggestion(), 23)

    expect(blockTexts(broken.doc)).toEqual(['Vor BaumpflegePflege n', 'ach'])
  })

  it('lässt den Umbruch unmittelbar hinter dem Vorschlag zu', () => {
    const broken = brokenAt(stateWithOpenSuggestion(), 21)

    expect(blockTexts(broken.doc)).toEqual(['Vor BaumpflegePflege', ' nach'])
  })

  it('lässt den Umbruch unmittelbar vor dem Vorschlag zu', () => {
    const broken = brokenAt(stateWithOpenSuggestion(), 5)

    expect(blockTexts(broken.doc)).toEqual(['Vor ', 'BaumpflegePflege nach'])
  })
})

/**
 * Ein Blockart-Vorschlag trägt als einziger keine Marke: er ist ein Attribut am Block. Sein
 * Bereich ist deshalb dieser Block — eine Regel, die nur über Marken spricht, übersieht ihn.
 */
function stateWithBlockTypeChange(leadingParagraph = false): EditorState {
  const suggested = schema.nodes.paragraph.create(
    { blockTypeChange: { suggestionId: 's9', from: 'paragraph', to: 'heading2' } },
    schema.text('Baumpflege'),
  )
  const blocks = leadingParagraph
    ? [schema.nodes.paragraph.create(null, schema.text('Vorher')), suggested]
    : [suggested]

  return createEditorState(schema.topNodeType.create(null, blocks))
}

function blockTypeChangeIds(doc: ProseMirrorNode): string[] {
  const ids: string[] = []
  doc.forEach((block) => {
    const change = block.attrs.blockTypeChange as { suggestionId?: string } | null
    if (change?.suggestionId) ids.push(change.suggestionId)
  })

  return ids
}

describe('Bearbeitung am Block eines Blockart-Vorschlags', () => {
  it('lehnt den Umbruch mitten im Block ab', () => {
    const state = stateWithBlockTypeChange()

    const broken = brokenAt(state, 5)

    expect(broken.doc.toJSON()).toEqual(state.doc.toJSON())
  })

  it('lässt den Umbruch am Ende des Blocks zu', () => {
    const state = stateWithBlockTypeChange()

    const broken = brokenAt(state, 11)

    expect(blockTexts(broken.doc)).toEqual(['Baumpflege', ''])
    expect(blockTypeChangeIds(broken.doc)).toEqual(['s9'])
  })

  /**
   * Beim Verschmelzen fällt das Attribut des hinteren Blocks weg. Der Text bliebe stehen, die
   * Auszeichnung wäre weg — und beim nächsten Laden verschwände die offene Vorschlagszeile
   * lautlos, ohne dass sie je jemand entschieden hätte.
   */
  it('lehnt das Verschmelzen mit dem Nachbarblock ab', () => {
    const state = stateWithBlockTypeChange(true)
    const withCursor = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 9)))

    let merged = withCursor
    joinBackward(withCursor, (transaction) => {
      merged = withCursor.apply(transaction)
    })

    expect(merged.doc.toJSON()).toEqual(state.doc.toJSON())
  })

  /**
   * Über die Blockgrenze hinweg ersetzt, stehen danach zwar wieder zwei Blöcke da, aber neu
   * geschnittene: der Rest des Vorschlagstextes liegt in einem Block, der mit fremdem Inhalt
   * anfängt. Auch das ist ein Verschmelzen mit dem Nachbarn, und die Blockzahl verrät es nicht.
   */
  it('lehnt das Ersetzen über die Blockgrenze hinweg ab', () => {
    const state = createEditorState(
      documentOf(paragraph(text('Vorher')), blockTypeChanged('s9', text('Baumpflege'))),
    )
    const pasted = new Slice(
      Fragment.fromArray([paragraph(text('Eins')), paragraph(text('Zwei'))]),
      1,
      1,
    )

    const replaced = state.apply(state.tr.replace(4, 13, pasted))

    expect(replaced.doc.toJSON()).toEqual(state.doc.toJSON())
  })

  /**
   * Auch in einen leeren Nachbarn hinein verschmolzen, hat der Block sein Attribut verloren,
   * während sein Text steht. Der Anfang des entstandenen Blocks verrät es nicht — er liegt
   * dort, wo der leere Block anfing —, wohl aber, dass ein Block weniger dasteht.
   */
  it('lehnt das Verschmelzen in einen leeren Nachbarblock ab', () => {
    const state = createEditorState(
      documentOf(paragraph(), blockTypeChanged('s9', text('Baumpflege'))),
    )

    const merged = state.apply(state.tr.join(2))

    expect(merged.doc.toJSON()).toEqual(state.doc.toJSON())
  })

  /** Wer den Text wegwirft, wirft den Vorschlag darauf mit weg — das ist keine Teilung. */
  it('lässt das Löschen des ganzen Blockinhalts zu', () => {
    const state = stateWithBlockTypeChange()

    const emptied = state.apply(state.tr.delete(1, 11))

    expect(emptied.doc.textContent).toBe('')
  })

  /**
   * Ein Kommando des Moduls nimmt dem Block sein Attribut, wenn der Vorschlag entschieden
   * wird. Es verantwortet seine Auszeichnungen selbst — hier steht ihm nichts im Weg.
   */
  it('lässt ein Kommando des Moduls die Auszeichnung selbst abräumen', () => {
    const state = stateWithBlockTypeChange()

    const decided = state.apply(
      state.tr
        .setNodeAttribute(0, 'blockTypeChange', null)
        .insertText('!', 11)
        .setMeta(suggestionCommandMeta, true),
    )

    expect(blockTypeChangeIds(decided.doc)).toEqual([])
    expect(decided.doc.textContent).toBe('Baumpflege!')
  })
})
