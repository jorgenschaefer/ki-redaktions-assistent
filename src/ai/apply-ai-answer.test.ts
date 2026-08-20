import type { EditorState } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '@/editor/editor-state'
import { committedText } from '@/suggestions/committed-text'
import { findSuggestionInvariantViolations } from '@/suggestions/suggestion-invariants'
import { findMarkupRanges } from '@/suggestions/suggestion-range'
import { bulletList, documentOf, paragraph, text } from '@/suggestions/test-documents'
import type { AiAnswer } from './ai-answer'
import { applyAiAnswer, type AppliedAiAnswer } from './apply-ai-answer'

const satz = 'Parkbetreiber müssen liefern'

const state = createEditorState(documentOf(paragraph(text(satz))))

/** Die markierte Stelle des Threads: hier immer der ganze Absatz. */
const thread = { id: 't1', markedPlace: { from: 1, to: 1 + satz.length } }

function answerWith(...instructions: AiAnswer['instructions']): AiAnswer {
  return { reply: 'Zwei Kleinigkeiten sind mir aufgefallen.', instructions }
}

/** Wie der Editor es täte: jede Transaktion der Reihe nach an den Zustand. */
function replayed(from: EditorState, applied: AppliedAiAnswer): EditorState {
  return applied.transactions.reduce((current, transaction) => current.apply(transaction), from)
}

function applied(current: EditorState, answer: AiAnswer, place = thread): AppliedAiAnswer {
  const outcome = applyAiAnswer(current, place, answer)
  expect(findSuggestionInvariantViolations(outcome.state.doc)).toEqual([])

  return outcome
}

describe('Eine Antwort der KI verarbeiten', () => {
  it('macht aus dem Antworttext eine Nachricht der KI', () => {
    const outcome = applied(state, answerWith())

    expect(outcome.message).toMatchObject({
      author: 'ki',
      body: expect.stringContaining('Zwei Kleinigkeiten sind mir aufgefallen.'),
    })
  })

  it('macht aus jeder Anweisung einen offenen Vorschlag dieses Threads', () => {
    const outcome = applied(
      state,
      answerWith(
        { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' },
        { type: 'text', quote: 'liefern', replacement: 'liefern zügig', reason: 'Zügiger.' },
      ),
    )

    expect(outcome.threadId).toBe('t1')
    expect(outcome.suggestions).toMatchObject([
      { reason: 'Höflicher.', status: 'pending', decision: null },
      { reason: 'Zügiger.', status: 'pending', decision: null },
    ])
    expect([...findMarkupRanges(outcome.state.doc, 'suggestionId').keys()].sort()).toEqual(
      outcome.suggestions.map((suggestion) => suggestion.id).sort(),
    )
  })

  /** Der Editor bekommt Transaktionen, keinen fertigen Zustand — beide führen zum selben Text. */
  /**
   * Die Zeilen werden nach ihrer Anlegezeit gelesen. Trügen alle Vorschläge einer Antwort
   * dieselbe, entschiede die Kennung — und die Karte zeigte sie in zufälliger Reihenfolge.
   */
  it('legt die Vorschläge einer Antwort der Reihe nach an', () => {
    const outcome = applied(
      state,
      answerWith(
        { type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' },
        { type: 'text', quote: 'liefern', replacement: 'liefern zügig', reason: 'Zügiger.' },
      ),
    )

    const [first, second] = outcome.suggestions

    expect(first.createdAt.getTime()).toBeLessThan(second.createdAt.getTime())
  })

  it('führt mit seinen Transaktionen zu demselben Dokument', () => {
    const outcome = applied(
      state,
      answerWith({ type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' }),
    )

    expect(replayed(state, outcome).doc.toJSON()).toEqual(outcome.state.doc.toJSON())
  })

  /** Die Nachricht steht auch dann im Thread, wenn nichts daraus geworden ist. */
  it('schreibt die Nachricht auch ohne jede verwertbare Anweisung', () => {
    const outcome = applied(state, answerWith())

    expect(outcome.suggestions).toEqual([])
    expect(outcome.transactions).toEqual([])
    expect(outcome.message.body).toContain('Zwei Kleinigkeiten sind mir aufgefallen.')
  })

  it('lässt den festgeschriebenen Text unangetastet', () => {
    const outcome = applied(
      state,
      answerWith({ type: 'text', quote: 'müssen', replacement: 'sollen', reason: 'Höflicher.' }),
    )

    expect(committedText(outcome.state.doc)).toBe(satz)
  })
})

describe('Eine nicht auflösbare Anweisung', () => {
  const brauchbar = {
    type: 'text',
    quote: 'müssen',
    replacement: 'sollen',
    reason: 'Höflicher.',
  } as const

  /**
   * Je Ablehnungsgrund einmal: verworfen wird **nur** die eine Anweisung, der Thread sagt
   * welche und warum, und die übrigen derselben Antwort entstehen normal.
   */
  const faelle = [
    {
      name: 'ein Zitat, das nicht vorkommt',
      instruction: {
        type: 'text',
        quote: 'Wasserwerke',
        replacement: 'Stadtparks',
        reason: 'Falsch.',
      },
      begruendung: 'kommt in der markierten Stelle nicht vor',
    },
    {
      name: 'ein Zitat, das mehrfach vorkommt',
      instruction: { type: 'text', quote: 'e', replacement: 'é', reason: 'Schöner.' },
      begruendung: 'kommt in der markierten Stelle mehrfach vor',
    },
    {
      name: 'eine Anweisung, die nichts ändert',
      instruction: { type: 'text', quote: 'liefern', replacement: 'liefern', reason: 'Gleich.' },
      begruendung: 'ändert nichts',
    },
    {
      name: 'einen Ersatz mit Zeilenumbruch',
      instruction: {
        type: 'text',
        quote: 'liefern',
        replacement: 'liefern.\n\nDas ist ein zweiter Absatz.',
        reason: 'Mehr Stoff.',
      },
      begruendung: 'würde einen neuen Absatz einfügen',
    },
  ] as const

  for (const fall of faelle) {
    it(`verwirft ${fall.name} einzeln und nennt den Grund`, () => {
      const outcome = applied(state, answerWith(fall.instruction, brauchbar))

      expect(outcome.suggestions).toMatchObject([{ reason: 'Höflicher.' }])
      expect(outcome.message.body).toContain(fall.instruction.quote)
      expect(outcome.message.body).toContain(fall.begruendung)
    })
  }

  it('verwirft eine Blockart-Anweisung auf einen Listenpunkt und nennt den Grund', () => {
    const liste = createEditorState(documentOf(bulletList(paragraph(text(satz)))))
    const imListenpunkt = { id: 't1', markedPlace: { from: 3, to: 3 + satz.length } }

    const outcome = applied(
      liste,
      answerWith(
        { type: 'block', quote: 'Parkbetreiber', blockType: 'heading2', reason: 'Titel.' },
        brauchbar,
      ),
      imListenpunkt,
    )

    expect(outcome.suggestions).toMatchObject([{ reason: 'Höflicher.' }])
    expect(outcome.message.body).toContain('liegt in einem Listenpunkt')
  })

  it('verwirft ein Zitat über eine Absatzgrenze einzeln und nennt den Grund', () => {
    const zweiAbsaetze = createEditorState(
      documentOf(paragraph(text(satz)), paragraph(text('Das Band trägt die ersten Blüten.'))),
    )
    const ueberBeide = { id: 't1', markedPlace: { from: 1, to: zweiAbsaetze.doc.content.size - 1 } }

    const outcome = applied(
      zweiAbsaetze,
      answerWith(
        { type: 'text', quote: 'liefern\nDas', replacement: 'liefern. Das', reason: 'Fluss.' },
        brauchbar,
      ),
      ueberBeide,
    )

    expect(outcome.suggestions).toMatchObject([{ reason: 'Höflicher.' }])
    expect(outcome.message.body).toContain('reicht über eine Absatzgrenze')
  })

  it('verwirft eine Anweisung, die einen soeben entstandenen Vorschlag überschneidet', () => {
    const outcome = applied(
      state,
      answerWith(brauchbar, {
        type: 'text',
        quote: 'müssen liefern',
        replacement: 'liefern müssen',
        reason: 'Umgestellt.',
      }),
    )

    expect(outcome.suggestions).toMatchObject([{ reason: 'Höflicher.' }])
    expect(outcome.message.body).toContain('überschneidet einen offenen Vorschlag')
  })

  it('nennt den Antworttext auch dann, wenn jede Anweisung verfallen ist', () => {
    const outcome = applied(
      state,
      answerWith({
        type: 'text',
        quote: 'Wasserwerke',
        replacement: 'Stadtparks',
        reason: 'Falsch.',
      }),
    )

    expect(outcome.suggestions).toEqual([])
    expect(outcome.message.body).toContain('Zwei Kleinigkeiten sind mir aufgefallen.')
  })
})
