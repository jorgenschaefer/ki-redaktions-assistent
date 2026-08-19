import { describe, expect, it } from 'vitest'
import type { EditorState } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import { editorSchema as schema } from '@/editor/extensions'
import { suggestChange } from './suggest-change'
import { suggestionStates } from './suggestion-staleness'
import {
  blockTypeChanged,
  blockTypeChangedOnHeading,
  deleted,
  documentOf,
  inserted,
  paragraph,
  text,
} from './test-documents'

/** Ein offener `replace`: „müssen“ soll „sollen“ weichen. */
function replaceDocument() {
  return documentOf(
    paragraph(text('Parkbetreiber '), deleted('müssen', 's1'), inserted('sollen', 's1'), text(' liefern')),
  )
}

/**
 * Der Redakteur tippt: der Wächter nimmt dem Zeichen jede Marke ab, es gehört ihm allein.
 */
function typed(state: EditorState, character: string, at: number): EditorState {
  return state.apply(state.tr.insertText(character, at))
}

describe('ein offener Vorschlag auf unverändertem Text', () => {
  it('ist offen', () => {
    const state = createEditorState(replaceDocument())

    expect(suggestionStates(state.doc, ['s1'])).toEqual(new Map([['s1', 'open']]))
  })
})

describe('ein Vorschlag, in dessen Bereich der Redakteur geschrieben hat', () => {
  /**
   * Der Bindestrich mitten in „Parkbetreiber“ lässt die markierten Knoten unverändert — nur
   * der Bereich zwischen ihnen wächst. Wer die markierten Knoten vergliche, meldete
   * „unverändert“ und vernichtete die Eingabe beim Übernehmen.
   */
  it('ist veraltet, obwohl kein markierter Knoten sich geändert hat', () => {
    const state = createEditorState(
      documentOf(paragraph(deleted('Parkbetreiber', 's1'), inserted('Verwalter', 's1'))),
    )

    const after = typed(state, '-', 5)

    expect(after.doc.textContent).toBe('Park-betreiberVerwalter')
    expect(suggestionStates(after.doc, ['s1'])).toEqual(new Map([['s1', 'text-changed']]))
  })
})

describe('ein Vorschlag mit unmarkiertem Text hinter seiner Löschung', () => {
  /**
   * Gemessen wird bis zur letzten Löschmarke, nicht bis zur letzten Auszeichnung: was hinter
   * der Löschung steht, gehörte nie zum festgehaltenen Wortlaut.
   */
  it('ist offen, denn sein Wortlaut steht unverändert da', () => {
    const state = createEditorState(
      documentOf(paragraph(deleted('müssen', 's1'), inserted('sollen', 's1'))),
    )

    const after = typed(state, 'X', 7)

    expect(after.doc.textContent).toBe('müssenXsollen')
    expect(suggestionStates(after.doc, ['s1'])).toEqual(new Map([['s1', 'open']]))
  })
})

describe('ein offener setBlockType', () => {
  it('ist offen, solange der Block seine Ausgangsblockart trägt', () => {
    const state = createEditorState(documentOf(blockTypeChanged('s1', text('Öffentliche Grünflächen'))))

    expect(suggestionStates(state.doc, ['s1'])).toEqual(new Map([['s1', 'open']]))
  })

  /** Der Redakteur ist der Änderung zuvorgekommen: die Ausgangsblockart steht nicht mehr da. */
  it('ist veraltet, sobald der Block eine andere Blockart trägt', () => {
    const state = createEditorState(
      documentOf(blockTypeChangedOnHeading('s1', text('Öffentliche Grünflächen'))),
    )

    expect(suggestionStates(state.doc, ['s1'])).toEqual(new Map([['s1', 'text-changed']]))
  })
})

describe('eine offene Zeile ohne jede Auszeichnung im Dokument', () => {
  /**
   * Der Redakteur hat die Textstelle mitten in der Sitzung gelöscht. Bis zum nächsten Laden
   * steht die Zeile noch da, und ohne diesen Zustand böte ihre Karte ein Übernehmen an, das
   * nichts zu übernehmen hat.
   */
  it('ist veraltet mangels Auszeichnung', () => {
    const state = createEditorState(replaceDocument())

    const after = state.apply(state.tr.delete(15, 27))

    expect(after.doc.textContent).toBe('Parkbetreiber  liefern')
    expect(suggestionStates(after.doc, ['s1'])).toEqual(new Map([['s1', 'markup-gone']]))
  })
})

describe('ein reiner insert', () => {
  /**
   * Er trägt keine Löschmarke, hat also keinen festgehaltenen Wortlaut und keinen Bereich zu
   * vergleichen. Solange seine Einfügemarke im Dokument steht, ist er offen — gleich wie sehr
   * der Redakteur um ihn herum geschrieben hat.
   */
  it('veraltet nicht daran, dass der Text um ihn herum sich ändert', () => {
    const state = createEditorState(
      documentOf(paragraph(text('Parkbetreiber '), inserted('bald ', 's1'), text('liefern'))),
    )

    const after = typed(state, 'X', 5)

    expect(after.doc.textContent).toBe('ParkXbetreiber bald liefern')
    expect(suggestionStates(after.doc, ['s1'])).toEqual(new Map([['s1', 'open']]))
  })
})

describe('mehrere offene Zeilen', () => {
  it('bekommen je Zeile ihren eigenen Zustand', () => {
    const state = createEditorState(
      documentOf(
        paragraph(deleted('müssen', 's1'), text(' und '), deleted('sollen', 's2')),
      ),
    )

    const after = typed(state, '-', 3)

    expect(suggestionStates(after.doc, ['s1', 's2'])).toEqual(
      new Map([
        ['s1', 'text-changed'],
        ['s2', 'open'],
      ]),
    )
  })
})

describe('zwei Löschungen über demselben Text', () => {
  /**
   * Im Editor entsteht das nie — beim Anlegen wird eine Überschneidung abgelehnt. Aus dem
   * Speicher kann es hereinkommen, und dann muss jeder Vorschlag an **seinem** Wortlaut
   * gemessen werden: am fremden gemessen sähe der eine unverändert aus und ließe sich
   * übernehmen, obwohl er auf ganz anderen Text gemünzt war.
   */
  it('werden jede an ihrem eigenen festgehaltenen Wortlaut gemessen', () => {
    const state = createEditorState(
      documentOf(
        paragraph(
          schema.text('Parkbetreiber', [
            schema.marks.deletion.create({ suggestionId: 's1', quotedText: 'Parkbetreiber' }),
            schema.marks.deletion.create({ suggestionId: 's2', quotedText: 'Verwalter' }),
          ]),
        ),
      ),
    )

    expect(suggestionStates(state.doc, ['s1', 's2'])).toEqual(
      new Map([
        ['s1', 'open'],
        ['s2', 'text-changed'],
      ]),
    )
  })
})

describe('eine Löschung ohne festgehaltenen Wortlaut', () => {
  /** Ohne Vergleichsgröße lässt sich nicht sagen, worauf der Vorschlag einmal passte. */
  it('gilt als veraltet', () => {
    const state = createEditorState(
      documentOf(
        paragraph(
          schema.text('Parkbetreiber', [schema.marks.deletion.create({ suggestionId: 's1' })]),
        ),
      ),
    )

    expect(suggestionStates(state.doc, ['s1'])).toEqual(new Map([['s1', 'text-changed']]))
  })
})

describe('ein Vorschlag, wie das Kommando ihn anlegt', () => {
  const satz = 'Parkbetreiber müssen liefern'
  const ersterAbsatz = { from: 1, to: 1 + satz.length }

  function suggested() {
    const outcome = suggestChange(
      createEditorState(documentOf(paragraph(text(satz)))),
      { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Freundlicher.' },
      ersterAbsatz,
    )
    if (!outcome.ok) throw new Error(`unerwartet abgelehnt: ${outcome.rejection}`)

    return { state: outcome.state, suggestionId: outcome.suggestion.id }
  }

  /**
   * Der Wortlaut wird beim Anlegen über den abgeschnittenen Bereich festgehalten und hier über
   * denselben Bereich wieder gemessen. Wichen die beiden Rechnungen an den Rändern
   * auseinander, wäre jeder frische Vorschlag im Augenblick seines Entstehens veraltet.
   */
  it('ist im Augenblick seines Entstehens offen', () => {
    const { state, suggestionId } = suggested()

    expect(suggestionStates(state.doc, [suggestionId])).toEqual(new Map([[suggestionId, 'open']]))
  })

  it('veraltet, sobald der Redakteur in seinen Bereich schreibt', () => {
    const { state, suggestionId } = suggested()

    const after = typed(state, '-', 18)

    expect(after.doc.textContent).toBe('Parkbetreiber müs-ssollen liefern')
    expect(suggestionStates(after.doc, [suggestionId])).toEqual(
      new Map([[suggestionId, 'text-changed']]),
    )
  })
})
