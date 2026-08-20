import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { EditorState } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from './committed-text'
import { acceptSuggestion } from './decide-suggestion'
import { findSuggestionInvariantViolations } from './suggestion-invariants'
import { findSuggestionKind } from './suggestion-kind'
import {
  suggestChange,
  type ChangeInstruction,
  type SuggestChangeOutcome,
} from './suggest-change'
import {
  anchored,
  blockTypeChanged,
  bold,
  boldItalic,
  bulletList,
  deleted,
  documentOf,
  heading,
  inserted,
  paragraph,
  text,
} from './test-documents'

const satz = 'Parkbetreiber müssen liefern'

function stateWith(...blocks: Parameters<typeof documentOf>) {
  return createEditorState(documentOf(...blocks))
}

/** Die markierte Stelle des Threads; hier immer der ganze erste Absatz. */
const ersterAbsatz = { from: 1, to: 1 + satz.length }

/**
 * Nach **jeder** Operation muss die Invariantenprüfung schweigen — deshalb steht sie hier
 * und nicht in einzelnen Prüfungen: ein Vorschlag, der sie verletzt, ist auch dann falsch
 * entstanden, wenn der Text danach richtig aussieht.
 */
function created(outcome: SuggestChangeOutcome) {
  if (!outcome.ok) throw new Error(`unerwartet abgelehnt: ${outcome.rejection}`)
  expect(findSuggestionInvariantViolations(outcome.state.doc)).toEqual([])

  return outcome
}

/** Was die Löschmarken eines Vorschlags als Wortlaut festgehalten haben. */
function quotedTexts(doc: ProseMirrorNode, suggestionId: string): string[] {
  const quoted: string[] = []

  doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'deletion' && mark.attrs.suggestionId === suggestionId) {
        quoted.push(mark.attrs.quotedText)
      }
    }
  })

  return quoted
}

describe('Textanweisung als Vorschlag', () => {
  it('zeichnet Zitat und Ersatz als replace aus', () => {
    const state = stateWith(paragraph(text(satz)))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        {
          type: 'text',
          quote: 'müssen liefern',
          replacement: 'sind zur Lieferung verpflichtet',
          reason: 'Genauer.',
        },
        ersterAbsatz,
      ),
    )

    expect(suggestion.kind).toBe('replace')
    expect(suggestion.reason).toBe('Genauer.')
    expect(findSuggestionKind(after.doc, suggestion.id)).toBe('replace')
    expect(after.doc.textContent).toBe(
      'Parkbetreiber müssen liefernsind zur Lieferung verpflichtet',
    )
    expect(committedText(after.doc)).toBe(satz)
  })

  it('schneidet gemeinsamen Anfang und gemeinsames Ende ab, bevor es Marken setzt', () => {
    const state = stateWith(paragraph(text(satz)))

    const { state: after } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' },
        ersterAbsatz,
      ),
    )

    expect(after.doc.textContent).toBe('Parkbetreiber müsssollen liefern')
  })

  it('hängt einen Ersatz hinter das Zitat, ohne den nächsten Block anzufassen', () => {
    const state = stateWith(paragraph(text('Baum liefern')), paragraph(text('Pflege')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'liefern', replacement: 'liefern schnell', reason: 'Zügiger.' },
        { from: 1, to: 13 },
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(after.doc.childCount).toBe(2)
    expect(after.doc.child(0).textContent).toBe('Baum liefern schnell')
    expect(committedText(after.doc)).toBe('Baum liefern\nPflege')
  })

  it('schneidet nach Zeichen ab und nicht nach halben Zeichen', () => {
    const state = stateWith(paragraph(text('Wir liefern 😀 heute')))

    const { state: after } = created(
      suggestChange(
        state,
        { type: 'text', quote: '😀', replacement: '😁', reason: 'Anderes Gesicht.' },
        { from: 1, to: 20 },
      ),
    )

    expect(after.doc.textContent).toBe('Wir liefern 😀😁 heute')
    expect(committedText(after.doc)).toBe('Wir liefern 😀 heute')
  })

  it('lässt Anfang und Ende nicht dieselben Zeichen beanspruchen', () => {
    const state = stateWith(paragraph(text('Er sagte aa.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'aa', replacement: 'aaa', reason: 'Länger.' },
        { from: 1, to: 13 },
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(after.doc.textContent).toBe('Er sagte aaa.')
    expect(committedText(after.doc)).toBe('Er sagte aa.')
  })

  it('misst den Rest hinter einem abgeschnittenen Zeichen in ganzen Zeichen', () => {
    const state = stateWith(paragraph(text('Los 😀a Ende')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: '😀a', replacement: '😀b', reason: 'Anderer Buchstabe.' },
        { from: 1, to: 13 },
      ),
    )

    expect(suggestion.kind).toBe('replace')
    expect(after.doc.textContent).toBe('Los 😀ab Ende')
    expect(committedText(after.doc)).toBe('Los 😀a Ende')
    expect(quotedTexts(after.doc, suggestion.id)).toEqual(['a'])
  })

  it('macht aus einem leeren Ersatz einen reinen delete', () => {
    const state = stateWith(paragraph(text(satz)))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'müssen liefern', replacement: 'liefern', reason: 'Kürzer.' },
        ersterAbsatz,
      ),
    )

    expect(suggestion.kind).toBe('delete')
    expect(after.doc.textContent).toBe(satz)
    expect(committedText(after.doc)).toBe(satz)
    expect(quotedTexts(after.doc, suggestion.id)).toEqual(['müssen '])
  })

  it('macht aus einem leeren Zitat einen reinen insert', () => {
    const state = stateWith(paragraph(text(satz)))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'liefern', replacement: 'schnell liefern', reason: 'Deutlicher.' },
        ersterAbsatz,
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(after.doc.textContent).toBe('Parkbetreiber müssen schnell liefern')
    expect(committedText(after.doc)).toBe(satz)
    expect(quotedTexts(after.doc, suggestion.id)).toEqual([])
  })
})

/** Das Dokument, nachdem der Vorschlag übernommen wurde — der Stand, den der Redakteur behält. */
function accepted(state: EditorState, suggestionId: string): ProseMirrorNode {
  const outcome = acceptSuggestion(state, suggestionId)
  if (!outcome.ok) throw new Error(`unerwartet abgelehnt: ${outcome.rejection}`)

  return state.apply(outcome.transaction).doc
}

/** Die Textknoten eines Dokuments samt den Marken, die sie tragen. */
function markedPieces(doc: ProseMirrorNode): { text: string; marks: string[] }[] {
  const pieces: { text: string; marks: string[] }[] = []

  doc.descendants((node) => {
    if (!node.isText) return true
    pieces.push({ text: node.text ?? '', marks: node.marks.map((mark) => mark.type.name) })

    return false
  })

  return pieces
}

describe('Formatierung des ersetzten Textes', () => {
  it('gibt dem Ersatz die Formatierung, die an seiner Stelle gilt', () => {
    const state = stateWith(paragraph(text('Die '), bold('Baumpflege kommt'), text('.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'kommt', replacement: 'läuft', reason: 'Genauer.' },
        { from: 1, to: 22 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Die ', marks: [] },
      { text: 'Baumpflege läuft', marks: ['bold'] },
      { text: '.', marks: [] },
    ])
  })

  it('reißt ein formatiertes Wort auch von innen heraus nicht auf', () => {
    const state = stateWith(paragraph(text('Die '), bold('Baumpflege'), text(' kommt.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege', replacement: 'Baummpflege', reason: 'Tippfehler.' },
        { from: 1, to: 22 },
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Die ', marks: [] },
      { text: 'Baummpflege', marks: ['bold'] },
      { text: ' kommt.', marks: [] },
    ])
  })

  /**
   * Über eine Formatgrenze hinweg hat das Zitat keine einheitliche Formatierung. Der Ersatz
   * bekommt die an seiner Stelle — hier also die des Zitatendes, hinter dem er steht. Diese
   * Regel ist gewählt und nicht abgeleitet; sie ist die einzige, die ohne einen zweiten Fall
   * auskommt.
   */
  it('gibt dem Ersatz über eine Formatgrenze hinweg die Formatierung am Ende des Zitats', () => {
    const state = stateWith(paragraph(text('Baum'), bold('pflege kommt'), text('.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege', replacement: 'Wässerung', reason: 'Genauer.' },
        { from: 1, to: 18 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Wässerung kommt', marks: ['bold'] },
      { text: '.', marks: [] },
    ])
  })

  it('gibt auch einem vorangestellten Ersatz die Formatierung des Zitats', () => {
    const state = stateWith(paragraph(text('Wir warten. '), bold('Baumpflege'), text(' kommt.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege', replacement: 'Die Baumpflege', reason: 'Artikel fehlt.' },
        { from: 1, to: 30 },
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Wir warten. ', marks: [] },
      { text: 'Die Baumpflege', marks: ['bold'] },
      { text: ' kommt.', marks: [] },
    ])
  })

  it('nimmt die Formatierung nicht aus dem Text vor dem Zitat', () => {
    const state = stateWith(paragraph(bold('Wichtig: '), text('Baumpflege kommt.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege', replacement: 'Die Baumpflege', reason: 'Artikel fehlt.' },
        { from: 1, to: 27 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Wichtig: ', marks: ['bold'] },
      { text: 'Die Baumpflege kommt.', marks: [] },
    ])
  })

  it('nimmt die Formatierung nicht aus dem Text hinter dem Zitat', () => {
    const state = stateWith(paragraph(text('Die '), bold('Baumpflege'), text(' kommt.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege', replacement: 'Wässerung', reason: 'Genauer.' },
        { from: 1, to: 22 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Die ', marks: [] },
      { text: 'Wässerung', marks: ['bold'] },
      { text: ' kommt.', marks: [] },
    ])
  })

  /**
   * Das gemeinsame Ende von Zitat und Ersatz wird abgeschnitten und ändert sich nicht; der
   * Ersatz steht davor. Abgelesen wird deshalb an seiner Stelle und nicht am Ende des ganzen
   * Zitats — hier liegen die beiden erstmals auseinander.
   */
  it('nimmt die Formatierung nicht aus dem abgeschnittenen gemeinsamen Ende', () => {
    const state = stateWith(paragraph(text('Die '), bold('Baumpflege'), text('.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baumpflege.', replacement: 'Wässerung.', reason: 'Genauer.' },
        { from: 1, to: 16 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Die ', marks: [] },
      { text: 'Wässerung', marks: ['bold'] },
      { text: '.', marks: [] },
    ])
  })

  it('übernimmt die ganze Formatierung der Stelle und nicht nur eine Marke', () => {
    const state = stateWith(paragraph(text('Die '), boldItalic('Baumpflege kommt'), text('.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'kommt', replacement: 'läuft', reason: 'Genauer.' },
        { from: 1, to: 22 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Die ', marks: [] },
      { text: 'Baumpflege läuft', marks: ['bold', 'italic'] },
      { text: '.', marks: [] },
    ])
  })

  it('erbt die Ankermarke des Threads nicht, in dessen Stelle es ändert', () => {
    const state = stateWith(paragraph(anchored(bold('Baumpflege kommt'), 't1'), text('.')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'kommt', replacement: 'läuft', reason: 'Genauer.' },
        { from: 1, to: 17 },
      ),
    )

    expect(markedPieces(accepted(after, suggestion.id))).toEqual([
      { text: 'Baumpflege ', marks: ['bold', 'threadAnchor'] },
      { text: 'läuf', marks: ['bold'] },
      { text: 't', marks: ['bold', 'threadAnchor'] },
      { text: '.', marks: [] },
    ])
  })
})

describe('Festgehaltener Wortlaut an den Löschmarken', () => {
  it('hält das Zitat nach dem Abschneiden fest, an jeder Marke denselben', () => {
    const state = stateWith(paragraph(text('Parkbetreiber '), bold('müssen'), text(' liefern')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        {
          type: 'text',
          quote: 'müssen liefern',
          replacement: 'liefern müssen',
          reason: 'Umgestellt.',
        },
        ersterAbsatz,
      ),
    )

    expect(quotedTexts(after.doc, suggestion.id)).toEqual(['müssen liefer', 'müssen liefer'])
  })
})

/**
 * Auch nach einer Ablehnung muss die Invariantenprüfung schweigen. Dass dabei nichts am
 * Dokument hängen bleibt, trägt schon der Rückgabewert — eine Ablehnung gibt keinen Zustand
 * heraus. Wo dennoch eine halbe Spur möglich wäre, beim Blockart-Attribut, prüft der Test sie
 * eigens.
 */
function rejectedWith(state: ReturnType<typeof stateWith>, outcome: SuggestChangeOutcome) {
  if (outcome.ok) throw new Error(`unerwartet angenommen: ${outcome.suggestion.kind}`)
  expect(findSuggestionInvariantViolations(state.doc)).toEqual([])

  return outcome.rejection
}

describe('Anweisungen, die nicht zu Auszeichnungen werden', () => {
  it('lehnt ein Zitat ab, das in der markierten Stelle nicht vorkommt', () => {
    const state = stateWith(paragraph(text(satz)))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'Stadtlindenbäume', replacement: 'Baum', reason: 'Kürzer.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('quote-not-found')
  })

  it('lehnt ein Zitat ab, das mehrfach vorkommt', () => {
    const state = stateWith(paragraph(text('liefern und liefern')))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'liefern', replacement: 'leisten', reason: 'Anders.' },
      { from: 1, to: 20 },
    )

    expect(rejectedWith(state, outcome)).toBe('quote-ambiguous')
  })

  it('lehnt ein Zitat außerhalb der markierten Stelle ab, auch wenn es im Dokument steht', () => {
    const state = stateWith(paragraph(text(satz)), paragraph(text('Weitere Pflichten folgen.')))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'Pflichten', replacement: 'Auflagen', reason: 'Anders.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('quote-not-found')
  })

  it('lehnt eine Anweisung ohne Zitat ab, statt einen Block dafür anzulegen', () => {
    const state = stateWith(paragraph(text('Baum')), paragraph(text('Pflege')))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: '', replacement: 'Neu', reason: 'Ohne Anker.' },
      { from: 6, to: 6 },
    )

    expect(rejectedWith(state, outcome)).toBe('quote-not-found')
  })

  it('lehnt eine Anweisung über eine Blockgrenze hinweg ab', () => {
    const state = stateWith(paragraph(text('Baum')), paragraph(text('Pflege')))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'Baum\nPflege', replacement: 'Baumpflege', reason: 'Zusammen.' },
      { from: 1, to: 13 },
    )

    expect(rejectedWith(state, outcome)).toBe('crosses-block-boundary')
  })

  it('lehnt ein Zitat aus lauter Blockgrenze ab, auch wenn der Block davor nichts beisteuert', () => {
    const state = stateWith(paragraph(text('abc'), inserted('XYZ', 's1')), paragraph(text('Pflege')))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: '\n', replacement: '', reason: 'Zusammenziehen.' },
      { from: 4, to: 16 },
    )

    expect(rejectedWith(state, outcome)).toBe('crosses-block-boundary')
  })

  /**
   * Ein Umbruch im Ersatz stünde nach dem Übernehmen mitten in einem Textblock — und ein
   * Umbruch im festgeschriebenen Text bedeutet dort eine Blockgrenze, die es nicht gäbe.
   * Ein **einzelner** genügt dafür; er ist die Schwelle, die hier festgehalten wird.
   */
  it('lehnt einen Ersatz mit einem einzelnen Zeilenumbruch ab', () => {
    const state = stateWith(paragraph(text(satz)))

    const outcome = suggestChange(
      state,
      {
        type: 'text',
        quote: 'liefern',
        replacement: 'liefern.\nDas ist eine zweite Zeile.',
        reason: 'Mehr Stoff.',
      },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('line-break-in-replacement')
  })
})

describe('Anweisung über den Auszeichnungen eines offenen Vorschlags', () => {
  const offen = () =>
    stateWith(
      paragraph(
        text('Parkbetreiber '),
        deleted('müssen', 's1'),
        inserted('sollen', 's1'),
        text(' liefern'),
      ),
    )

  it('lehnt sie mit overlaps-pending ab', () => {
    const state = offen()

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'müssen', replacement: 'dürfen', reason: 'Anders.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('overlaps-pending')
  })

  it('lässt eine Einfügung unmittelbar vor einem offenen Vorschlag zu', () => {
    const state = stateWith(paragraph(text('Baum '), inserted('neu ', 's1'), text('Ende')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Baum ', replacement: 'Baum gut ', reason: 'Wertend.' },
        { from: 1, to: 15 },
      ),
    )

    expect(suggestion.kind).toBe('insert')
    expect(after.doc.textContent).toBe('Baum gut neu Ende')
  })

  it('lässt eine Löschung zu, die unmittelbar an einem offenen Vorschlag endet', () => {
    const state = stateWith(paragraph(text('Alt '), deleted('weg', 's1'), text(' Rest')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Alt ', replacement: '', reason: 'Kürzer.' },
        { from: 1, to: 13 },
      ),
    )

    expect(suggestion.kind).toBe('delete')
    expect(quotedTexts(after.doc, suggestion.id)).toEqual(['Alt '])
  })

  it('lässt eine Anweisung daneben im selben Block zu', () => {
    const state = offen()

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'text', quote: 'Parkbetreiber', replacement: 'Betreiber', reason: 'Kürzer.' },
        ersterAbsatz,
      ),
    )

    expect(suggestion.kind).toBe('replace')
    expect(findSuggestionKind(after.doc, 's1')).toBe('replace')
  })
})

/** Der Blockart-Vorschlag am Block, an dem er hängt. */
function blockTypeChangeIn(doc: ProseMirrorNode, blockIndex: number): unknown {
  return doc.child(blockIndex).attrs.blockTypeChange
}

describe('Blockart-Anweisung als Vorschlag', () => {
  it('setzt das Attribut mit der heutigen Blockart als Ausgangsart', () => {
    const state = stateWith(paragraph(text(satz)))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Als Titel.' },
        ersterAbsatz,
      ),
    )

    expect(suggestion.kind).toBe('setBlockType')
    expect(blockTypeChangeIn(after.doc, 0)).toEqual({
      suggestionId: suggestion.id,
      from: 'paragraph',
      to: 'heading2',
    })
    expect(after.doc.textContent).toBe(satz)
  })

  it('liest die Ausgangsart einer Überschrift als eigene Blockart', () => {
    const state = stateWith(heading(3, text(satz)))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Höher.' },
        ersterAbsatz,
      ),
    )

    expect(blockTypeChangeIn(after.doc, 0)).toEqual({
      suggestionId: suggestion.id,
      from: 'heading3',
      to: 'heading2',
    })
  })

  it('trifft den Block, der das Zitat enthält, und nicht den ersten', () => {
    const zweiterAbsatz = { from: satz.length + 3, to: satz.length + 3 + 'Pflege im Norden'.length }
    const state = stateWith(paragraph(text(satz)), heading(3, text('Pflege im Norden')))

    const { state: after, suggestion } = created(
      suggestChange(
        state,
        { type: 'block', quote: 'Pflege', blockType: 'heading2', reason: 'Als Zwischentitel.' },
        zweiterAbsatz,
      ),
    )

    expect(blockTypeChangeIn(after.doc, 0)).toBeNull()
    expect(blockTypeChangeIn(after.doc, 1)).toEqual({
      suggestionId: suggestion.id,
      from: 'heading3',
      to: 'heading2',
    })
  })

  it('verwirft eine Anweisung auf einen Block in einem Listenpunkt', () => {
    const state = stateWith(bulletList(paragraph(text('Parkbetreiber'))))

    const outcome = suggestChange(
      state,
      { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Als Titel.' },
      { from: 3, to: 16 },
    )

    expect(rejectedWith(state, outcome)).toBe('block-in-list-item')
  })

  it('lehnt einen Block ab, der schon einen Blockart-Vorschlag trägt', () => {
    const state = stateWith(blockTypeChanged('s1', text(satz)))

    const outcome = suggestChange(
      state,
      { type: 'block', quote: 'Parkbetreiber', blockType: 'heading3', reason: 'Kleiner.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('overlaps-pending')
    expect(blockTypeChangeIn(state.doc, 0)).toEqual({
      suggestionId: 's1',
      from: 'paragraph',
      to: 'heading2',
    })
  })
})

describe('Mehrere Anweisungen einer Antwort', () => {
  it('prüft jede gegen den Stand nach der vorigen', () => {
    const anweisungen: ChangeInstruction[] = [
      { type: 'text', quote: 'Parkbetreiber', replacement: 'Die Parkbetreiber', reason: 'Satz.' },
      { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' },
      { type: 'text', quote: 'liefern', replacement: 'schnell liefern', reason: 'Deutlicher.' },
      { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Als Titel.' },
      { type: 'text', quote: 'müssen', replacement: 'dürfen', reason: 'Nochmals.' },
    ]

    let state = stateWith(paragraph(text(satz)))
    let markedPlace = ersterAbsatz
    const outcomes = anweisungen.map((anweisung) => {
      const outcome = suggestChange(state, anweisung, markedPlace)
      if (outcome.ok) ({ state, markedPlace } = outcome)
      expect(findSuggestionInvariantViolations(state.doc)).toEqual([])

      return outcome
    })

    expect(
      outcomes.map((outcome) => (outcome.ok ? outcome.suggestion.kind : outcome.rejection)),
    ).toEqual(['insert', 'replace', 'insert', 'setBlockType', 'overlaps-pending'])
    expect(committedText(state.doc)).toBe(satz)
  })

  it('nimmt zwei Einfügungen an derselben Stelle an, die zweite vor der ersten', () => {
    let state = stateWith(paragraph(text('Baum liefern')))
    let markedPlace = { from: 1, to: 13 }

    for (const replacement of ['liefern schnell', 'liefern gern']) {
      const outcome = created(
        suggestChange(state, { type: 'text', quote: 'liefern', replacement, reason: 'Mehr.' }, markedPlace),
      )
      expect(outcome.suggestion.kind).toBe('insert')
      ;({ state, markedPlace } = outcome)
    }

    expect(state.doc.textContent).toBe('Baum liefern gern schnell')
    expect(committedText(state.doc)).toBe('Baum liefern')
  })

  it('lehnt eine Anweisung ab, die nichts ändert', () => {
    const state = stateWith(paragraph(text(satz)))

    const outcome = suggestChange(
      state,
      { type: 'text', quote: 'müssen', replacement: 'müssen', reason: 'Unverändert.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('no-change')
  })

  it('lehnt eine Blockart-Anweisung auf die schon vorhandene Blockart ab', () => {
    const state = stateWith(heading(2, text(satz)))

    const outcome = suggestChange(
      state,
      { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Unverändert.' },
      ersterAbsatz,
    )

    expect(rejectedWith(state, outcome)).toBe('no-change')
  })
})

/**
 * Der Editor muss jede Änderung als Transaktion an seine Ansicht schicken: ein fertiger
 * Zustand, den er von außen gesetzt bekäme, ginge an seinen Zuhörern vorbei — die Karte
 * neben dem Text erführe nie, dass sich das Dokument bewegt hat.
 */
describe('Der Weg des Kommandos in einen laufenden Editor', () => {
  it('gibt seine Transaktion mit heraus', () => {
    const state = stateWith(paragraph(text(satz)))
    const outcome = created(
      suggestChange(
        state,
        { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' },
        ersterAbsatz,
      ),
    )

    expect(state.apply(outcome.transaction).doc.toJSON()).toEqual(outcome.state.doc.toJSON())
  })
})
