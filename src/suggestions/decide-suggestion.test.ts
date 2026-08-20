import { undo } from '@tiptap/pm/history'
import { describe, expect, it } from 'vitest'
import type { EditorState } from '@tiptap/pm/state'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from './committed-text'
import {
  acceptSuggestion,
  countsAsDecision,
  decidedSuggestion,
  rejectSuggestion,
  type SuggestionDecisionOutcome,
} from './decide-suggestion'
import { findSuggestionInvariantViolations } from './suggestion-invariants'
import { findSuggestionKind } from './suggestion-kind'
import {
  blockTypeChanged,
  blockTypeChangedFromTo,
  blockTypeChangedOnHeading,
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
 * Ein Vorschlag, in den der Redakteur selbst hineingeschrieben hat. Getippt wird wirklich,
 * damit der Bindestrich dieselbe Spur hinterlässt wie im Editor: er trägt keine Marke und
 * gehört ihm, und der festgehaltene Wortlaut an den Löschmarken bleibt der von vorher.
 */
function typedIntoState(): EditorState {
  const state = stateWith(paragraph(deleted('Parkbetreiber', 's1'), inserted('Verwalter', 's1')))

  return state.apply(state.tr.insertText('-', 5))
}

/**
 * Ein Vorschlag, hinter dessen Löschung der Redakteur geschrieben hat: das „X“ liegt außerhalb
 * des Wortlauts und lässt den Vorschlag deshalb offen — anders als eines mitten hinein.
 */
function typedBehindDeletionState(): EditorState {
  const state = stateWith(paragraph(deleted('müssen', 's1'), inserted('sollen', 's1')))

  return state.apply(state.tr.insertText('X', 7))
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

  it('lässt unmarkierten Text neben den Marken unangetastet', () => {
    const state = typedBehindDeletionState()

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('Xsollen')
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

  /**
   * Die Gegenrichtung. Das Modell darf jede der drei Blockarten vorschlagen, also auch
   * „zurück auf Absatz" — und dieser Zweig der Zuordnung lief bis hierher ungeprüft.
   */
  it('setzt eine Überschrift zurück auf einen Absatz', () => {
    const state = stateWith(
      blockTypeChangedFromTo(
        { suggestionId: 's1', from: 'heading2', to: 'paragraph' },
        text('Öffentliche Grünflächen'),
      ),
    )

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(firstBlock(after)).toEqual({ type: 'paragraph', level: undefined, change: null })
    expect(after.doc.textContent).toBe('Öffentliche Grünflächen')
  })

  it('setzt auch die zweite Überschriftsstufe', () => {
    const state = stateWith(
      blockTypeChangedFromTo(
        { suggestionId: 's1', from: 'paragraph', to: 'heading3' },
        text('Öffentliche Grünflächen'),
      ),
    )

    const after = decided(acceptSuggestion(state, 's1'), state)

    expect(firstBlock(after)).toEqual({ type: 'heading', level: 3, change: null })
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

  /** Der markierte Text zählt, nicht der Bereich: was der Redakteur dazwischen schrieb, ist nicht Teil des Vorschlags. */
  it('nimmt in den Schnappschuss nur den markierten Text auf', () => {
    const outcome = rejectSuggestion(typedIntoState(), 's1')

    expect(outcome.ok && outcome.decision).toEqual({
      kind: 'replace',
      deletedText: 'Parkbetreiber',
      insertedText: 'Verwalter',
    })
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

describe('ein veralteter Vorschlag', () => {
  /**
   * Der Bindestrich mitten in „Parkbetreiber“ gehört dem Redakteur. Ein Übernehmen löschte den
   * ganzen markierten Text und damit seine Eingabe — die Sperre sitzt deshalb im Kommando und
   * nicht erst in der Oberfläche davor.
   */
  it('lässt sich nicht übernehmen, wenn der Redakteur in ihn hineingeschrieben hat', () => {
    const state = typedIntoState()

    expect(acceptSuggestion(state, 's1')).toEqual({ ok: false, rejection: 'stale' })
    expect(state.doc.textContent).toBe('Park-betreiberVerwalter')
  })

  it('lässt sich nicht übernehmen, wenn der Block nicht mehr seine Ausgangsblockart trägt', () => {
    const state = stateWith(blockTypeChangedOnHeading('s1', text('Öffentliche Grünflächen')))

    expect(acceptSuggestion(state, 's1')).toEqual({ ok: false, rejection: 'stale' })
  })

  it('lässt sich weiterhin verwerfen', () => {
    const state = typedIntoState()

    const after = decided(rejectSuggestion(state, 's1'), state)

    expect(after.doc.textContent).toBe('Park-betreiber')
    expect(findSuggestionKind(after.doc, 's1')).toBeNull()
  })
})

function undone(state: EditorState): EditorState {
  let undoneState = state
  undo(state, (transaction) => {
    undoneState = state.apply(transaction)
  })

  return undoneState
}

describe('Was als Entscheidung zählt', () => {
  const rejection = (rejection: 'not-pending' | 'stale' | 'block-in-list-item') =>
    ({ ok: false, rejection }) as const

  it('zählt ein gelungenes Kommando immer', () => {
    const outcome = acceptSuggestion(blockTypeState(), 's1')

    expect(countsAsDecision('accept', outcome)).toBe(true)
  })

  /**
   * Von der Zeile steht im Dokument nichts mehr — dort ist nur nichts mehr zu tun. Verworfen
   * gehört sie trotzdem, sonst käme die Karte nach jedem Laden zurück.
   */
  it('zählt ein Verwerfen ohne Auszeichnung im Dokument', () => {
    expect(countsAsDecision('reject', rejection('not-pending'))).toBe(true)
  })

  /** Übernehmen kann sie dagegen niemand mehr: es gibt nichts zu übernehmen. */
  it('zählt dasselbe beim Übernehmen nicht', () => {
    expect(countsAsDecision('accept', rejection('not-pending'))).toBe(false)
  })

  it('zählt eine Sperre in keiner Richtung', () => {
    for (const blocked of ['stale', 'block-in-list-item'] as const) {
      expect(countsAsDecision('accept', rejection(blocked))).toBe(false)
      expect(countsAsDecision('reject', rejection(blocked))).toBe(false)
    }
  })
})

describe('Die Zeile nach der Entscheidung', () => {
  const pending = {
    id: 's1',
    reason: '„Baumpflege“ ist Jargon.',
    status: 'pending',
    createdAt: new Date('2026-08-19T10:05:00Z'),
    decision: null,
  } as const

  it('trägt beim Übernehmen den Schnappschuss des Kommandos', () => {
    const outcome = acceptSuggestion(blockTypeState(), 's1')

    expect(decidedSuggestion(pending, 'accept', outcome)).toMatchObject({
      status: 'accepted',
      decision: { kind: 'setBlockType', from: 'paragraph', to: 'heading2' },
    })
  })

  it('trägt beim Verwerfen den Status des Verwerfens', () => {
    const outcome = rejectSuggestion(blockTypeState(), 's1')

    expect(decidedSuggestion(pending, 'reject', outcome).status).toBe('rejected')
  })

  /**
   * Ohne Auszeichnung gibt es nichts, woraus ein Schnappschuss entstünde. Die Karte zeigt dann
   * einen Eintrag ohne Inhalt — ehrlicher als ein erfundener.
   */
  it('bleibt ohne Schnappschuss, wo im Dokument nichts mehr stand', () => {
    const decided = decidedSuggestion(pending, 'reject', {
      ok: false,
      rejection: 'not-pending',
    })

    expect(decided).toMatchObject({ status: 'rejected', decision: null })
  })

  it('lässt Kennung, Begründung und Anlegezeit unangetastet', () => {
    const outcome = rejectSuggestion(blockTypeState(), 's1')

    expect(decidedSuggestion(pending, 'reject', outcome)).toMatchObject({
      id: 's1',
      reason: '„Baumpflege“ ist Jargon.',
      createdAt: pending.createdAt,
    })
  })
})
