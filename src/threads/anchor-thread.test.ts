import { undo } from '@tiptap/pm/history'
import type { EditorState } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { applyAiAnswer } from '@/ai/apply-ai-answer'
import { createEditorState } from '@/editor/editor-state'
import { findMarkupRanges, type DocumentRange } from '@/suggestions/suggestion-range'
import { documentOf, inserted, paragraph, text } from '@/suggestions/test-documents'
import { anchorThread, removeThreadAnchor } from './anchor-thread'

/** Die Kennungen, die ein Textstück unter seinen Ankermarken trägt. */
function threadIdsIn(state: { doc: { nodeAt: (position: number) => unknown } }, position: number) {
  const node = state.doc.nodeAt(position) as { marks: { type: { name: string }; attrs: Record<string, string> }[] }

  return node.marks.filter((mark) => mark.type.name === 'threadAnchor').map((mark) => mark.attrs.threadId)
}

/** Rückgängig, wie Ctrl-Z es auslöst. */
function undone(state: EditorState): EditorState {
  let undoneState = state
  undo(state, (transaction) => {
    undoneState = state.apply(transaction)
  })

  return undoneState
}

/**
 * Ein Absatz, in dem ein offener Vorschlag ein Wort einfügt, und die Spanne dieser Einfügung —
 * genau das, was der Redakteur auswählt, wenn er das vorgeschlagene Wort markiert.
 */
function afterInsertingZuegig(): { state: EditorState; place: DocumentRange } {
  const satz = 'Die Baumpflege kommt'
  const applied = applyAiAnswer(
    createEditorState(documentOf(paragraph(text(satz)))),
    { id: 't1', markedPlace: { from: 1, to: 1 + satz.length } },
    {
      reply: 'Eine Kleinigkeit.',
      instructions: [
        {
          type: 'text',
          quote: 'Baumpflege kommt',
          replacement: 'Baumpflege kommt zügig',
          reason: 'Zügiger.',
        },
      ],
    },
  )
  const [place] = [...findMarkupRanges(applied.state.doc, 'suggestionId').values()]

  return { state: applied.state, place }
}

describe('Eine Textstelle verankern', () => {
  it('legt den Anker über die Auswahl und hält ihren Wortlaut fest', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    const { transaction, thread } = anchorThread(state, { from: 5, to: 17 })
    const anchoredState = state.apply(transaction)

    expect(thread.quotedText).toBe('Süd-Tor-Beet')
    expect(threadIdsIn(anchoredState, 5)).toEqual([thread.id])
  })

  /**
   * Der Wortlaut ist die Klartextprojektion über die Spanne: was eine offene Einfügung
   * beisteuert, steht im Dokument, ist aber nie festgeschrieben worden.
   */
  it('lässt den Text einer offenen Einfügung aus dem Wortlaut heraus', () => {
    const state = createEditorState(
      documentOf(paragraph(text('Das '), inserted('neue ', 's1'), text('Süd-Tor-Beet'))),
    )

    const { thread } = anchorThread(state, { from: 1, to: 22 })

    expect(thread.quotedText).toBe('Das Süd-Tor-Beet')
  })

  /**
   * Anker dürfen einander überlappen: der zweite verdrängt den ersten nicht, sondern steht
   * neben ihm in derselben Markenmenge.
   */
  it('verankert auch über einem bestehenden Anker', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    const first = anchorThread(state, { from: 1, to: 9 })
    const afterFirst = state.apply(first.transaction)
    const second = anchorThread(afterFirst, { from: 5, to: 17 })
    const afterSecond = afterFirst.apply(second.transaction)

    expect(threadIdsIn(afterSecond, 5).sort()).toEqual([first.thread.id, second.thread.id].sort())
  })

  /**
   * Eine leere Spanne bekäme keine Marke und damit keine markierte Stelle. Der Thread stünde
   * von seinem ersten Augenblick an ohne Anker da — das meldet das Kommando, statt es
   * anzulegen.
   */
  it('verweigert die leere Spanne', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))

    expect(() => anchorThread(state, { from: 5, to: 5 })).toThrow(RangeError)
  })

  /**
   * Der Text einer offenen Einfügung stand nie im festgeschriebenen Text. Liegt die Auswahl
   * **ganz** unter einer, bliebe als Wortlaut nichts übrig: die Karte stünde ohne Kopf da, und
   * die markierte Stelle des Threads hielte kein Zeichen, in dem sich ein Zitat auflösen ließe.
   *
   * Der Zustand entsteht hier über dieselben Kommandos wie in der Oberfläche — von Hand
   * gebaut belegte er nicht, dass die Anwendung ihn überhaupt erreicht.
   */
  it('verweigert eine Auswahl ganz unter einer offenen Einfügung', () => {
    const { state, place } = afterInsertingZuegig()

    expect(() => anchorThread(state, place)).toThrow(RangeError)
  })

  /**
   * Eine Blockgrenze steht in der Projektion als Zeilenumbruch. Deckt eine Auswahl außer ihm
   * nichts Festgeschriebenes, wäre der Wortlaut ein bloßer Umbruch: die Karte trüge einen
   * Namen aus Leerraum, den die Vorlesehilfe verwirft, und aufzulösen wäre darin nichts.
   */
  it('verweigert eine Auswahl, die außer der Blockgrenze nichts Festgeschriebenes deckt', () => {
    const state = createEditorState(
      documentOf(
        paragraph(text('Baumpflege'), inserted(' zügig', 's1')),
        paragraph(text('Und weiter')),
      ),
    )

    expect(() => anchorThread(state, { from: 13, to: 19 })).toThrow(RangeError)
  })

  /** Aus demselben Grund: ein Wortlaut aus lauter Leerzeichen ist keiner. */
  it('verweigert eine Auswahl, deren Wortlaut nur aus Leerraum bestünde', () => {
    const state = createEditorState(documentOf(paragraph(text('a '), inserted('neu', 's1'))))

    expect(() => anchorThread(state, { from: 2, to: 6 })).toThrow(RangeError)
  })

  /**
   * Die Karte in der Seitenleiste kennt die Undo-Historie nicht. Nähme Rückgängig dem
   * Dokument den Anker, stünde die Karte ohne Stelle da — eine Auszeichnung und eine Zeile,
   * die nicht mehr zueinander gehören.
   */
  it('lässt sich nicht rückgängig machen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const { transaction, thread } = anchorThread(state, { from: 5, to: 17 })

    const afterUndo = undone(state.apply(transaction))

    expect(threadIdsIn(afterUndo, 5)).toEqual([thread.id])
  })
})

describe('Einen Anker entfernen', () => {
  /**
   * Löschen lässt den Text unberührt und trifft allein den eigenen Anker: der überlappende
   * Anker eines anderen Threads bleibt stehen.
   */
  it('nimmt allein dem eigenen Thread die Marke und lässt den Text stehen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const first = anchorThread(state, { from: 1, to: 9 })
    const afterFirst = state.apply(first.transaction)
    const second = anchorThread(afterFirst, { from: 5, to: 17 })
    const anchoredState = afterFirst.apply(second.transaction)

    const cleared = anchoredState.apply(removeThreadAnchor(anchoredState, first.thread.id))

    expect(cleared.doc.textContent).toBe('Das Süd-Tor-Beet')
    expect(threadIdsIn(cleared, 5)).toEqual([second.thread.id])
    expect(threadIdsIn(cleared, 1)).toEqual([])
  })

  /** Und ebenso wenig rückgängig zu machen: die gelöschte Karte käme sonst nicht mit zurück. */
  it('lässt sich nicht rückgängig machen', () => {
    const state = createEditorState(documentOf(paragraph(text('Das Süd-Tor-Beet'))))
    const anchored = state.apply(anchorThread(state, { from: 5, to: 17 }).transaction)
    const first = anchorThread(anchored, { from: 1, to: 9 })
    const cleared = anchored.apply(removeThreadAnchor(anchored, first.thread.id))

    expect(threadIdsIn(undone(cleared), 5)).toHaveLength(1)
    expect(threadIdsIn(undone(cleared), 1)).toEqual([])
  })
})
