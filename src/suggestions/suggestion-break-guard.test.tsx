import { Editor } from '@tiptap/core'
import { splitBlock } from '@tiptap/pm/commands'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { TextSelection } from '@tiptap/pm/state'
import { EditorView } from '@tiptap/pm/view'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { editorExtensions, editorSchema as schema } from '@/editor/extensions'
import type { Suggestion } from './suggestion'
import { breakRejectedHint, suggestionBreakGuardKey } from './suggestion-break-guard'
import { isOpenOnCard, suggestionsOnCard } from './suggestion-on-card'
import { blockTypeChanged, documentOf, paragraph, text } from './test-documents'

/** „[Baumpflege] nach“ mit einer offenen Löschung von 1 bis 11. */
function viewWithOpenSuggestion(): EditorView {
  const deletion = schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Baumpflege' })
  const paragraph = schema.nodes.paragraph.create(null, [
    schema.text('Baumpflege', [deletion]),
    schema.text(' nach'),
  ])

  return new EditorView(document.createElement('div'), {
    state: createEditorState(schema.topNodeType.create(null, paragraph)),
  })
}

function breakAt(view: EditorView, position: number) {
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, position)))
  splitBlock(view.state, view.dispatch.bind(view))
}

describe('Grund des abgelehnten Umbruchs', () => {
  it('steht nach der Ablehnung am Zustand des Editors', async () => {
    const view = viewWithOpenSuggestion()

    breakAt(view, 5)
    await Promise.resolve()

    expect(suggestionBreakGuardKey.getState(view.state)).toBe(breakRejectedHint)
    expect(view.state.doc.childCount).toBe(1)

    view.destroy()
  })

  it('steht ohne Ablehnung nicht da', async () => {
    const view = viewWithOpenSuggestion()

    breakAt(view, 13)
    await Promise.resolve()

    expect(suggestionBreakGuardKey.getState(view.state)).toBeNull()

    view.destroy()
  })

  /** Wer weiterschreibt, hat den Hinweis gelesen — er soll nicht über der nächsten Eingabe stehen. */
  it('verschwindet, sobald das Dokument sich wieder ändert', async () => {
    const view = viewWithOpenSuggestion()
    breakAt(view, 5)
    await Promise.resolve()

    view.dispatch(view.state.tr.insertText('X', 5))

    expect(suggestionBreakGuardKey.getState(view.state)).toBeNull()

    view.destroy()
  })
})

/**
 * Gearbeitet wird am vollständigen `Editor`, weil erst er die Kommandos der Werkzeugleiste
 * kennt und sie durch dieselbe Prüfkette schickt wie ein Tastendruck.
 */
function editorWith(...blocks: ProseMirrorNode[]): Editor {
  return new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: documentOf(...blocks).toJSON(),
  })
}

/** Die Zeile neben dem Dokument: ohne Auszeichnung darin wäre über sie nichts bekannt. */
const openBlockTypeSuggestion: Suggestion = {
  id: 's9',
  reason: 'Die Zeile gliedert den Text.',
  status: 'pending',
  createdAt: new Date(0),
  decision: null,
}

describe('Umtypen eines Blocks mit offenem Blockart-Vorschlag', () => {
  /**
   * Über den ganzen Block hinweg ausgewählt, gibt die Werkzeugleiste dem neuen Block die
   * Attribute des alten nicht mit — das Attribut des Vorschlags fällt schon in der Eingabe
   * des Redakteurs weg. Genau so sah eine Umtypung bisher aus wie ein Verschmelzen.
   */
  it('macht den ganz ausgewählten Absatz sofort zur Überschrift', async () => {
    const editor = editorWith(blockTypeChanged('s9', text('Baumpflege')))
    editor.commands.selectAll()

    editor.chain().focus().toggleHeading({ level: 2 }).run()
    // Abgewartet, damit ein etwaiger Grund am Zustand stünde, bevor er verneint wird.
    await Promise.resolve()

    expect(editor.state.doc.firstChild?.type.name).toBe('heading')
    expect(editor.state.doc.firstChild?.attrs.level).toBe(2)
    expect(suggestionBreakGuardKey.getState(editor.state)).toBeNull()

    editor.destroy()
  })

  /**
   * Der häufigere Griff: der Cursor steht im Block. Hier reicht die Werkzeugleiste die
   * Attribute des Absatzes weiter, und erst die Markenbereinigung nimmt dem neu gesetzten
   * Block sein Attribut ab — der Umbruchschutz sieht diesen Weg gar nicht. Er steht hier,
   * damit die gewöhnliche Bedienung nicht unbemerkt hinter der ausgewählten zurückfällt.
   */
  it('macht den Absatz auch vom Cursor aus sofort zur Überschrift', async () => {
    const editor = editorWith(blockTypeChanged('s9', text('Baumpflege')))
    editor.commands.setTextSelection(3)

    editor.chain().focus().toggleHeading({ level: 2 }).run()
    await Promise.resolve()

    expect(editor.state.doc.firstChild?.type.name).toBe('heading')
    expect(editor.state.doc.firstChild?.attrs.blockTypeChange).toBeNull()
    expect(suggestionBreakGuardKey.getState(editor.state)).toBeNull()

    editor.destroy()
  })

  /**
   * Die Gegenprobe: das Verschmelzen nimmt dem hinteren Block sein Attribut genauso, ist aber
   * weiter abgelehnt. Ohne sie wäre die Regel bloß verschoben statt geschärft.
   */
  it('lehnt das Verschmelzen mit dem Nachbarblock weiter ab und nennt den Grund', async () => {
    const editor = editorWith(paragraph(text('Vorher')), blockTypeChanged('s9', text('Baumpflege')))
    const before = editor.state.doc.toJSON()
    editor.commands.setTextSelection(9)

    editor.commands.joinBackward()
    await Promise.resolve()

    expect(editor.state.doc.toJSON()).toEqual(before)
    expect(suggestionBreakGuardKey.getState(editor.state)).toBe(breakRejectedHint)

    editor.destroy()
  })

  /**
   * Der Kreis schließt sich an der Karte: der Vorschlag ist damit nicht verschwunden, sondern
   * veraltet — er steht weiter zur Entscheidung, aber nur noch zum Verwerfen. Veraltet ist er
   * hier, weil von ihm keine Auszeichnung mehr im Dokument steht; eine Ausgangsblockart, an
   * der er sich messen könnte, hat die Umtypung ihm mitgenommen.
   */
  it('macht den Vorschlag darauf veraltet und nur noch verwerfbar', () => {
    const editor = editorWith(blockTypeChanged('s9', text('Baumpflege')))
    editor.commands.selectAll()

    editor.chain().focus().toggleHeading({ level: 2 }).run()

    const [onCard] = suggestionsOnCard(editor.state.doc, [openBlockTypeSuggestion])
    expect(onCard.state).toBe('markup-gone')
    expect(isOpenOnCard(onCard)).toBe(true)

    editor.destroy()
  })
})
