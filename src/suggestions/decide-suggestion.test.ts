import { undo } from '@tiptap/pm/history'
import { describe, expect, it } from 'vitest'
import type { EditorState } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from './committed-text'
import {
  acceptSuggestion,
  rejectSuggestion,
  type SuggestionDecisionOutcome,
} from './decide-suggestion'
import { findSuggestionInvariantViolations } from './suggestion-invariants'
import { findSuggestionKind } from './suggestion-kind'
import {
  blockTypeChanged,
  bulletList,
  deleted,
  documentOf,
  inserted,
  paragraph,
  text,
} from './test-documents'

function stateWith(...blocks: Parameters<typeof documentOf>) {
  return createEditorState(documentOf(...blocks))
}

/**
 * Nach **jeder** Entscheidung muss die Invariantenprüfung schweigen: ein Dokument, in dem
 * halbe Auszeichnungen zurückbleiben, ist auch dann falsch, wenn der Text richtig aussieht.
 */
function decided(outcome: SuggestionDecisionOutcome, state: EditorState): EditorState {
  if (!outcome.ok) throw new Error(`unerwartet abgelehnt: ${outcome.rejection}`)

  const after = state.apply(outcome.transaction)
  expect(findSuggestionInvariantViolations(after.doc)).toEqual([])

  return after
}

/** Ein offener `replace`: „müssen“ soll „sollen“ weichen. */
function replaceState(): EditorState {
  return stateWith(
    paragraph(text('Parkbetreiber '), deleted('müssen', 's1'), inserted('sollen', 's1'), text(' liefern')),
  )
}

/** Ein offener `insert`: „bald “ soll dazukommen. */
function insertState(): EditorState {
  return stateWith(paragraph(text('Parkbetreiber '), inserted('bald ', 's1'), text('liefern')))
}

/** Ein offener `delete`: „bald “ soll weg. */
function deleteState(): EditorState {
  return stateWith(paragraph(text('Parkbetreiber '), deleted('bald ', 's1'), text('liefern')))
}

/**
 * Ein Vorschlag, in den der Redakteur selbst hineingeschrieben hat: der Bindestrich trägt
 * keine Marke und gehört ihm — er überlebt beide Entscheidungen.
 */
function typedIntoState(): EditorState {
  return stateWith(
    paragraph(deleted('Park', 's1'), text('-'), deleted('betreiber', 's1'), inserted('Verwalter', 's1')),
  )
}

/** Ein offener `setBlockType`: aus dem Absatz soll eine Überschrift 2 werden. */
function blockTypeState(): EditorState {
  return stateWith(blockTypeChanged('s1', text('Öffentliche Grünflächen')))
}

/** Die Blockart des ersten Blocks, wie das Schema sie führt. */
function firstBlock(state: EditorState) {
  const block = state.doc.child(0)

  return { type: block.type.name, level: block.attrs.level, change: block.attrs.blockTypeChange }
}

describe('einen Vorschlag übernehmen', () => {
  it('nimmt einem replace den gelöschten Text und der Einfügung ihre Marke', () => {
    const state = replaceState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(committedText(after.doc)).toBe('Parkbetreiber sollen liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('lässt einem insert seinen Text und nimmt ihm nur die Marke', () => {
    const state = insertState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(committedText(after.doc)).toBe('Parkbetreiber bald liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('nimmt einem delete seinen Text', () => {
    const state = deleteState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('Parkbetreiber liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('lässt unmarkierten Text im Inneren unangetastet', () => {
    const state = typedIntoState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('-Verwalter')
  })

  it('lässt andere offene Vorschläge unberührt', () => {
    const state = stateWith(
      paragraph(deleted('Baum', 's1'), inserted('Busch', 's1'), text(' und '), deleted('Wasser', 's2')),
    )

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(findSuggestionKind(after.doc, 's2')).toBe('delete')
    expect(committedText(after.doc)).toBe('Busch und Wasser')
  })

  it('setzt bei einem setBlockType die Zielblockart und nimmt das Attribut fort', () => {
    const state = blockTypeState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(firstBlock(after)).toEqual({ type: 'heading', level: 2, change: null })
    expect(after.doc.textContent).toBe('Öffentliche Grünflächen')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('hält Ausgangs- und Zielblockart eines setBlockType als Protokoll fest', () => {
    const outcome = acceptSuggestion(blockTypeState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({
      kind: 'setBlockType',
      from: 'paragraph',
      to: 'heading2',
    })
  })

  it('hält den gelöschten und den eingefügten Text als Protokoll fest', () => {
    const outcome = acceptSuggestion(replaceState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({
      kind: 'replace',
      deletedText: 'müssen',
      insertedText: 'sollen',
    })
  })

  it('hält den eingefügten Text eines insert als Protokoll fest', () => {
    const outcome = acceptSuggestion(insertState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({ kind: 'insert', insertedText: 'bald ' })
  })

  it('hält den gelöschten Text eines delete als Protokoll fest', () => {
    const outcome = acceptSuggestion(deleteState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({ kind: 'delete', deletedText: 'bald ' })
  })

  /** Der markierte Text zählt, nicht der Bereich: was der Redakteur dazwischen schrieb, ist nicht Teil des Vorschlags. */
  it('nimmt in den Schnappschuss nur den markierten Text auf', () => {
    const outcome = acceptSuggestion(typedIntoState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({
      kind: 'replace',
      deletedText: 'Parkbetreiber',
      insertedText: 'Verwalter',
    })
  })
})

describe('einen Vorschlag verwerfen', () => {
  it('nimmt einem insert seinen Text und lässt den festgeschriebenen stehen', () => {
    const state = insertState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('Parkbetreiber liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('lässt einem delete seinen Text und nimmt ihm nur die Marke', () => {
    const state = deleteState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(committedText(after.doc)).toBe('Parkbetreiber bald liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('lässt unmarkierten Text im Inneren unangetastet', () => {
    const state = typedIntoState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('Park-betreiber')
  })

  /** Der Schnappschuss beschreibt den Vorschlag, nicht die Entscheidung — er ist derselbe. */
  it('hält denselben Protokollschnappschuss fest wie das Übernehmen', () => {
    const outcome = rejectSuggestion(replaceState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({
      kind: 'replace',
      deletedText: 'müssen',
      insertedText: 'sollen',
    })
  })

  it('lässt einem setBlockType seine Blockart und nimmt nur das Attribut fort', () => {
    const state = blockTypeState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(firstBlock(after)).toEqual({ type: 'paragraph', level: undefined, change: null })
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })

  it('lässt den festgeschriebenen Text eines replace unverändert', () => {
    const state = replaceState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(committedText(after.doc)).toBe('Parkbetreiber müssen liefern')
    expect(after.doc.textContent).toBe('Parkbetreiber müssen liefern')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })
})

describe('einen entschiedenen Vorschlag', () => {
  it('lässt sich nicht ein zweites Mal entscheiden', () => {
    const state = replaceState()
    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(acceptSuggestion(after, 's1')).toEqual({ ok: false, rejection: 'not-pending' })
    expect(rejectSuggestion(after, 's1')).toEqual({ ok: false, rejection: 'not-pending' })
  })

  it('holt Rückgängig nicht zurück', () => {
    const state = replaceState()
    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(findSuggestionKind(undone(after).doc, 's1')).toBeNull()
    expect(committedText(undone(after).doc)).toBe('Parkbetreiber sollen liefern')
  })
})

describe('ein Blockart-Vorschlag in einem Listenpunkt', () => {
  /**
   * Für einen Listenpunkt gibt es keine Zielart. Der Vorschlag entsteht nie so, der Redakteur
   * kann seinen Block aber nachträglich einrücken — dann ist die Blockart nicht mehr zu
   * setzen, und ein stilles Gelingen verbrauchte den Vorschlag, ohne etwas zu ändern.
   */
  it('lässt sich nicht übernehmen', () => {
    const state = stateWith(bulletList(blockTypeChanged('s1', text('Baumpflege'))))

    expect(acceptSuggestion(state, 's1')).toEqual({
      ok: false,
      rejection: 'block-in-list-item',
    })
    expect(state.doc.child(0).child(0).child(0).attrs.blockTypeChange).not.toBeNull()
  })

  it('lässt sich dort trotzdem verwerfen', () => {
    const state = stateWith(bulletList(blockTypeChanged('s1', text('Baumpflege'))))

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(after.doc.child(0).child(0).child(0).attrs.blockTypeChange).toBeNull()
    expect(after.doc.textContent).toBe('Baumpflege')
  })
})

describe('eine nie vergebene Kennung', () => {
  it('ist ebenso wenig entscheidbar', () => {
    expect(acceptSuggestion(replaceState(), 'unbekannt')).toEqual({
      ok: false,
      rejection: 'not-pending',
    })
  })
})

function undone(state: EditorState): EditorState {
  let undoneState = state
  undo(state, (transaction) => {
    undoneState = state.apply(transaction)
  })

  return undoneState
}
